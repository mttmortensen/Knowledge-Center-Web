<script lang="ts">
	// The Connected apps section of Settings: keys other apps use to sign in to KC as you.
	import { onMount } from 'svelte';
	import { connectedAppsApi } from '$lib/api/auth';
	import { auth } from '$lib/stores/auth.svelte';
	import type { ConnectedApp, CreatedApiKey } from '$lib/types/api';
	import { API_BASE_URL } from '$lib/api/config';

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

	const remove = (app: ConnectedApp) =>
		run(async () => {
			if (!confirm(`Disconnect ${app.Name}? It can't reach KC from its next request. What it already wrote stays.`)) return;
			await connectedAppsApi.remove(app.ApiKeyId);
			if (made?.ApiKey.ApiKeyId === app.ApiKeyId) made = null;
			await load();
		});

	function formatDate(iso: string | null) {
		return iso ? new Date(iso).toLocaleString() : 'never';
	}
</script>

<section class="card settings-section" id="connected-apps">
	<h2>Connected apps</h2>
	<p class="muted">
		Apps that can read and write your KC with a key. A connected app can delete single logs and Learn
		entries but nothing else, and can't touch your passkeys or other keys.
	</p>

	{#if error}
		<div class="error-banner" role="alert">{error}</div>
	{/if}

	{#if auth.isDemo}
		<p class="muted">Demo mode has no connected apps.</p>
	{:else}
		{#if loading && apps.length === 0}
			<p class="muted">Loading…</p>
		{:else}
			<div class="app-list">
				{#each apps as app (app.ApiKeyId)}
					<div class="row-between app-row">
						<div>
							<strong>{app.Name}</strong>
							<div class="muted small">
								Key ends in {app.Hint} · added {formatDate(app.CreatedAt)} · last used {formatDate(app.LastUsedAt)}
							</div>
						</div>
						<button class="danger" onclick={() => remove(app)} disabled={busy}>Disconnect</button>
					</div>
				{:else}
					<p class="muted">Nothing connected yet.</p>
				{/each}
			</div>
		{/if}

		<div class="subsection">
			{#if made}
				<h3>Key for {made.ApiKey.Name}</h3>
				<p class="muted">
					Copy it now: KC can't show it again. Paste it into {made.ApiKey.Name}'s settings with this address:
				</p>
				<p><code>{address}</code></p>
				<input class="key" type="text" readonly value={made.Key} aria-label="Key" onfocus={(e) => e.currentTarget.select()} />
				<div class="row buttons">
					<button class="primary" onclick={copy}>{copied ? 'Copied' : 'Copy key'}</button>
					<button onclick={() => (made = null)}>Done</button>
				</div>
			{:else}
				<h3>Connect an app</h3>
				<form
					class="row"
					onsubmit={(e) => {
						e.preventDefault();
						create();
					}}
				>
					<input type="text" bind:value={name} placeholder="App name" maxlength="100" aria-label="App name" />
					<button type="submit" class="primary" disabled={busy || !name.trim()}>Create key</button>
				</form>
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
	.app-list {
		margin-top: 0.5rem;
	}
	.app-row {
		padding: 0.6rem 0;
		border-bottom: 1px solid var(--border);
		gap: 1rem;
	}
	.app-row:last-child {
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
	.key {
		font-family: ui-monospace, monospace;
	}
	.buttons {
		margin-top: 0.6rem;
	}
</style>
