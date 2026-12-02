<script lang="ts">
	// The Passkeys section of Settings: the devices that can sign in, and adding more.
	import { onMount } from 'svelte';
	import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
	import { guessDeviceName, passkeyError, passkeysApi, registerPasskey } from '$lib/api/auth';
	import { auth } from '$lib/stores/auth.svelte';
	import type { PasskeyDevice, SetupCode } from '$lib/types/api';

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

	const remove = (p: PasskeyDevice) =>
		run(async () => {
			const name = p.Name ?? 'this passkey';
			const warning = p.IsCurrent ? ' You signed in with it, so this device will be signed out.' : '';
			if (!confirm(`Remove ${name}?${warning}`)) return;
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

<section class="card settings-section" id="passkeys">
	<h2>Passkeys</h2>
	<p class="muted">
		The devices that can sign in to KC. Passkeys usually sync across your devices (iCloud Keychain, Google
		Password Manager, Windows Hello with a phone), so you may only need one.
	</p>

	{#if error}
		<div class="error-banner">{error}</div>
	{/if}

	{#if auth.isDemo}
		<p class="muted">Demo mode has no passkeys.</p>
	{:else}
		{#if loading}
			<p class="muted">Loading…</p>
		{:else}
			<div class="passkey-list">
				{#each passkeys as p (p.PasskeyId)}
					<div class="row-between passkey-row">
						<div>
							<strong>{p.Name ?? 'Unnamed passkey'}</strong>
							{#if p.IsCurrent}<span class="tag-pill">this session</span>{/if}
							<div class="muted small">
								Added {formatDate(p.CreatedAt)} · last used {formatDate(p.LastUsedAt)}
							</div>
						</div>
						<button
							class="danger"
							onclick={() => remove(p)}
							disabled={busy || passkeys.length === 1}
							title={passkeys.length === 1 ? "Your only passkey: add another before removing it" : undefined}
							>Remove</button
						>
					</div>
				{:else}
					<p class="muted">No passkeys yet.</p>
				{/each}
			</div>
		{/if}

		<div class="subsection">
			<h3>Add this device</h3>
			<form
				class="row"
				onsubmit={(e) => {
					e.preventDefault();
					addThisDevice();
				}}
			>
				<input type="text" bind:value={deviceName} placeholder="Name this device" maxlength="100" />
				<button type="submit" class="primary" disabled={busy || !supported}>
					{busy ? 'Waiting for your device…' : 'Create passkey'}
				</button>
			</form>
		</div>

		<div class="subsection">
			<h3>Add another device</h3>
			<p class="muted">
				For a device that doesn't share your passkeys: make a one-time code here, then on that device go to
				<strong>kc.mortensens.cc/login</strong> → “Use a setup code”.
			</p>
			{#if setupCode}
				<p class="setup-code">{setupCode.Code}</p>
				<p class="muted small">Works once. Expires {formatDate(setupCode.ExpiresAt)}.</p>
			{:else}
				<button onclick={issueCode} disabled={busy}>Make a setup code</button>
			{/if}
		</div>
	{/if}
</section>

<style>
	h2 {
		margin: 0 0 0.35rem;
		font-size: 1.1rem;
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 0.95rem;
	}
	.passkey-list {
		margin-top: 0.5rem;
	}
	.passkey-row {
		padding: 0.6rem 0;
		border-bottom: 1px solid var(--border);
		gap: 1rem;
	}
	.passkey-row:last-child {
		border-bottom: none;
	}
	.subsection {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border);
	}
	.small {
		font-size: 0.8rem;
	}
	.setup-code {
		font-family: ui-monospace, monospace;
		font-size: 1.6rem;
		letter-spacing: 0.15em;
		margin: 0.5rem 0;
	}
</style>
