<script lang="ts">
	// The Passkeys section of Settings: the devices that can sign in, and adding more.
	import { onMount } from 'svelte';
	import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
	import { guessDeviceName, passkeyError, passkeysApi, registerPasskey } from '$lib/api/auth';
	import { auth } from '$lib/stores/auth.svelte';
	import type { PasskeyDevice, SetupCode } from '$lib/types/api';
	import { Button, Dialog, Pill, Row, Window } from '$lib/wb';

	let passkeys = $state<PasskeyDevice[]>([]);
	let loading = $state(true);
	let error = $state('');
	let busy = $state(false);
	let deviceName = $state(guessDeviceName());
	let setupCode = $state<SetupCode | null>(null);
	const supported = browserSupportsWebAuthn();

	async function load() {
		loading = true;
		try {
			passkeys = await passkeysApi.list();
		} catch (err) {
			error = passkeyError(err);
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function run(action: () => Promise<void>) {
		error = '';
		busy = true;
		try {
			await action();
		} catch (err) {
			error = passkeyError(err);
		} finally {
			busy = false;
		}
	}

	// Signed in already, so no setup code: this device's new passkey joins your account.
	const addThisDevice = () =>
		run(async () => {
			await registerPasskey(null, deviceName.trim() || null);
			await load();
		});

	/** The passkey waiting on the Remove dialog's answer. */
	let removing = $state<PasskeyDevice | null>(null);

	const remove = (p: PasskeyDevice) =>
		run(async () => {
			removing = null;
			await passkeysApi.remove(p.PasskeyId);
			if (p.IsCurrent) auth.clearSession();
			else await load();
		});

	const issueCode = () =>
		run(async () => {
			setupCode = await passkeysApi.issueSetupCode();
		});

	function formatDate(iso: string | null) {
		return iso ? new Date(iso).toLocaleString() : 'never';
	}
</script>

<div id="passkeys">
	<Window title="Passkeys">
		{#snippet status()}{auth.isDemo ? 'Demo mode has no passkeys' : `${passkeys.length} ${passkeys.length === 1 ? 'passkey' : 'passkeys'}`}{/snippet}
		<p class="intro">
			The devices that can sign in to KC. Passkeys usually sync across your devices (iCloud Keychain, Google
			Password Manager, Windows Hello with a phone), so you may only need one.
		</p>

		{#if error}<p class="problem">{error}</p>{/if}

		{#if !auth.isDemo}
			<div class="list">
				<Row head cols="minmax(0,1fr) auto"><span>Device</span><span></span></Row>
				{#if loading}
					<Row><span>Loading…</span></Row>
				{:else}
					{#each passkeys as p (p.PasskeyId)}
						<Row cols="minmax(0,1fr) auto">
							<span class="device">
								<span>{p.Name ?? 'Unnamed passkey'} {#if p.IsCurrent}<Pill size="sm">this session</Pill>{/if}</span>
								<small>Added {formatDate(p.CreatedAt)} · last used {formatDate(p.LastUsedAt)}</small>
							</span>
							<Button
								small
								variant="danger"
								onclick={() => (removing = p)}
								disabled={busy || passkeys.length === 1}
								title={passkeys.length === 1 ? 'Your only passkey: add another before removing it' : undefined}
								>Remove</Button
							>
						</Row>
					{:else}
						<Row><span>No passkeys yet.</span></Row>
					{/each}
				{/if}
			</div>

			<div class="sub">
				<div class="cap">Add this device</div>
				<form
					class="inline"
					onsubmit={(e) => {
						e.preventDefault();
						addThisDevice();
					}}
				>
					<input type="text" bind:value={deviceName} placeholder="Name this device" maxlength="100" aria-label="Device name" />
					<Button type="submit" variant="default" disabled={busy || !supported}>
						{busy ? 'Waiting for your device…' : 'Create passkey'}
					</Button>
				</form>
			</div>

			<div class="sub">
				<div class="cap">Add another device</div>
				<p>
					For a device that doesn't share your passkeys: make a one-time code here, then on that device go to
					<b>kc.mortensens.cc/login</b> → “Use a setup code”.
				</p>
				{#if setupCode}
					<p class="code">{setupCode.Code}</p>
					<p>Works once. Expires {formatDate(setupCode.ExpiresAt)}.</p>
				{:else}
					<Button onclick={issueCode} disabled={busy}>Make a setup code</Button>
				{/if}
			</div>
		{/if}
	</Window>
</div>

<Dialog open={!!removing} title="Remove this passkey?" escLabel="Keep it" onclose={() => (removing = null)} width="460px">
	<p>
		Remove {removing?.Name ?? 'this passkey'}? It can't sign in to KC again.{#if removing?.IsCurrent}
			You signed in with it, so this device will be signed out.{/if}
	</p>
	{#snippet actions()}
		<Button variant="danger" onclick={() => removing && remove(removing)}>Remove</Button>
		<Button variant="default" onclick={() => (removing = null)}>Keep it</Button>
	{/snippet}
</Dialog>

<style>
	.intro,
	.problem {
		margin: 0;
		padding: 16px 20px;
		font-size: 14px;
	}
	.problem::before {
		content: '! ';
		font-weight: 700;
	}
	.list {
		border-top: var(--line);
		border-bottom: var(--line);
	}
	.device {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 6px 0;
		min-width: 0;
	}
	.device small {
		font-size: 14px;
	}
	.sub {
		padding: 16px 20px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		align-items: flex-start;
	}
	.sub + .sub {
		border-top: var(--line-dotted);
	}
	.sub p {
		margin: 0;
		font-size: 14px;
	}
	.inline {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		width: 100%;
	}
	.inline input {
		flex: 1 1 220px;
		width: auto;
	}
	.code {
		font-family: var(--font-read);
		font-size: 26px !important;
		letter-spacing: 0.15em;
	}
</style>
