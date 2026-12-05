<script lang="ts">
	// The Theme section of Settings, in the Classic layout. Each theme is a whole
	// layout of the app; using another one swaps this page for its version.
	// Same store as the Workbench Settings page: $lib/stores/theme.svelte.ts.
	import { tick } from 'svelte';
	import { theme } from '$lib/stores/theme.svelte';

	let renaming = $state<string | null>(null);
	let draft = $state('');
	let field = $state<HTMLInputElement>();

	async function startRename(id: string) {
		renaming = id;
		draft = theme.nameOf(id);
		await tick();
		field?.select();
	}

	function saveRename(event: SubmitEvent) {
		event.preventDefault();
		if (renaming) theme.rename(renaming, draft);
		renaming = null;
	}
</script>

<section class="card settings-section" id="themes">
	<h2>Theme</h2>
	<p class="muted">
		Each theme is a whole layout of the app: its own nav, pages and look. Switch any time with the
		{theme.info.glyph} button in the nav; your pick stays until you switch again. The default is what this device
		starts on.
	</p>

	<div class="theme-list">
		{#each theme.list as t (t.id)}
			{@const inUse = t.id === theme.current}
			{@const isDefault = t.id === theme.defaultId}
			<div class="row-between theme-row">
				<div class="what">
					{#if renaming === t.id}
						<form class="row" onsubmit={saveRename}>
							<input
								onkeydown={(e) => {
									if (e.key === 'Escape') renaming = null;
								}}
								bind:this={field}
								bind:value={draft}
								maxlength="40"
								placeholder={t.name}
								aria-label="Name for the {t.name} theme"
							/>
							<button type="submit" class="primary">Save</button>
							<button type="button" onclick={() => (renaming = null)}>Cancel</button>
						</form>
						<div class="muted small">Leave blank to go back to “{t.name}”.</div>
					{:else}
						<strong>{t.glyph} {t.label}</strong>
						{#if inUse}<span class="tag-pill">in use</span>{/if}
						{#if isDefault}<span class="tag-pill">default</span>{/if}
						<div class="muted small">{t.blurb}</div>
					{/if}
				</div>
				{#if renaming !== t.id}
					<div class="row acts">
						{#if !inUse}<button class="primary" onclick={() => theme.use(t.id)}>Use</button>{/if}
						{#if !isDefault}<button onclick={() => theme.setDefault(t.id)}>Make default</button>{/if}
						<button onclick={() => startRename(t.id)}>Rename</button>
					</div>
				{/if}
			</div>
		{/each}
	</div>

	{#if theme.overridden}
		<div class="subsection row-between">
			<span class="muted">You're using {theme.nameOf(theme.current)}; this device's default is {theme.nameOf(theme.defaultId)}.</span>
			<button onclick={() => theme.resetToDefault()}>Reset to default</button>
		</div>
	{/if}
</section>

<style>
	h2 {
		margin: 0 0 0.35rem;
		font-size: 1.1rem;
	}
	.theme-list {
		margin-top: 0.5rem;
	}
	.theme-row {
		padding: 0.6rem 0;
		border-bottom: 1px solid var(--border);
		gap: 1rem;
	}
	.theme-row:last-child {
		border-bottom: none;
	}
	.what .tag-pill {
		margin-left: 0.4rem;
	}
	.acts {
		flex-wrap: wrap;
		justify-content: flex-end;
	}
	.subsection {
		margin-top: 1rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border);
		gap: 1rem;
	}
	.small {
		font-size: 0.8rem;
	}
</style>
