<script lang="ts">
	// The Connected apps section of Settings: keys other apps use to sign in to KC as you.
	import { onMount } from 'svelte';
	import { connectedAppsApi } from '$lib/api/auth';
	import { auth } from '$lib/stores/auth.svelte';
	import type { ConnectedApp, CreatedApiKey } from '$lib/types/api';
	import { API_BASE_URL } from '$lib/api/config';
	import { Button, Dialog, Row, Window } from '$lib/wb';

	/** Where the other app reaches this API: what you type next to the key. */
	const address = new URL(API_BASE_URL, location.origin).href.replace(/\/api$/, '');

	let apps = $state<ConnectedApp[]>([]);
	let loading = $state(true);
	let error = $state('');
	let busy = $state(false);
	let name = $state('Syllabus');
	/** The key just made. It lives only here, until you leave the page or press Done. */
	let made = $state<CreatedApiKey | null>(null);
	let copied = $state(false);

	async function load() {
		loading = true;
		try {
			apps = await connectedAppsApi.list();
		} catch (err) {
			error = message(err);
		} finally {
			loading = false;
		}
	}

	onMount(async () => {
		await load();
		// Syllabus links straight here, and the page is drawn too late for the browser to find the anchor itself.
		if (location.hash === '#connected-apps') document.getElementById('connected-apps')?.scrollIntoView();
	});

	const message = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Please try again.');

	async function run(action: () => Promise<void>) {
		error = '';
		busy = true;
		try {
			await action();
		} catch (err) {
			error = message(err);
		} finally {
			busy = false;
		}
	}

	const create = () =>
		run(async () => {
			made = await connectedAppsApi.create(name.trim());
			copied = false;
			await load();
		});

	async function copy() {
		if (!made) return;
		try {
			await navigator.clipboard.writeText(made.Key);
			copied = true;
		} catch {
			error = 'Copying was blocked. Select the key and copy it yourself.';
		}
	}

	/** The app waiting on the Disconnect dialog's answer. */
	let removing = $state<ConnectedApp | null>(null);

	const remove = (app: ConnectedApp) =>
		run(async () => {
			removing = null;
			await connectedAppsApi.remove(app.ApiKeyId);
			if (made?.ApiKey.ApiKeyId === app.ApiKeyId) made = null;
			await load();
		});

	function formatDate(iso: string | null) {
		return iso ? new Date(iso).toLocaleString() : 'never';
	}
</script>

<div id="connected-apps">
	<Window title="Connected apps">
		{#snippet status()}{auth.isDemo ? 'Demo mode has no connected apps' : `${apps.length} connected`}{/snippet}
		<p class="intro">
			Apps that can read and write your KC with a key. A connected app can delete single logs
			and Learn entries but nothing else, and can't touch your passkeys or other keys.
		</p>

		{#if error}<p class="problem" role="alert">{error}</p>{/if}

		{#if !auth.isDemo}
			<div class="list">
				<Row head cols="minmax(0,1fr) auto"><span>App</span><span></span></Row>
				{#if loading && apps.length === 0}
					<Row><span>Loading…</span></Row>
				{:else}
					{#each apps as app (app.ApiKeyId)}
						<Row cols="minmax(0,1fr) auto">
							<span class="app">
								<span>{app.Name}</span>
								<small>Key ends in {app.Hint} · added {formatDate(app.CreatedAt)} · last used {formatDate(app.LastUsedAt)}</small>
							</span>
							<Button small variant="danger" onclick={() => (removing = app)} disabled={busy}>Disconnect</Button>
						</Row>
					{:else}
						<Row><span>Nothing connected yet.</span></Row>
					{/each}
				{/if}
			</div>

			<div class="sub">
				{#if made}
					<div class="cap">Key for {made.ApiKey.Name}</div>
					<p>Copy it now: KC can't show it again. Paste it into {made.ApiKey.Name}'s settings with this address:</p>
					<p><code>{address}</code></p>
					<input class="key" type="text" readonly value={made.Key} aria-label="Key" onfocus={(e) => e.currentTarget.select()} />
					<div class="inline">
						<Button variant="default" onclick={copy}>{copied ? 'Copied' : 'Copy key'}</Button>
						<Button onclick={() => (made = null)}>Done</Button>
					</div>
				{:else}
					<div class="cap">Connect an app</div>
					<form
						class="inline"
						onsubmit={(e) => {
							e.preventDefault();
							create();
						}}
					>
						<input type="text" bind:value={name} placeholder="App name" maxlength="100" aria-label="App name" />
						<Button type="submit" variant="default" disabled={busy || !name.trim()}>Create key</Button>
					</form>
				{/if}
			</div>
		{/if}
	</Window>
</div>

<Dialog open={!!removing} title="Disconnect this app?" escLabel="Keep it" onclose={() => (removing = null)} width="460px">
	<p>{removing?.Name ?? 'The app'} can't reach KC from its next request. What it already wrote stays.</p>
	{#snippet actions()}
		<Button variant="danger" onclick={() => removing && remove(removing)}>Disconnect</Button>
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
	.app {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 6px 0;
		min-width: 0;
	}
	.app small {
		font-size: 14px;
	}
	.sub {
		padding: 16px 20px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		align-items: flex-start;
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
	.key {
		width: 100%;
		font-family: var(--font-read);
	}
</style>
