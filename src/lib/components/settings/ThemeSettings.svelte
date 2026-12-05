<!--
	The Themes section of Settings: one row per theme, with a small preview drawn
	in that theme, what it's doing now (in use / default), and Use, Make default
	and Rename. Everything here is saved on this device only (see the theme store).

	Renaming opens an inline field and pushes its own key scope, so while you type
	the footer shows ⏎ Save · Esc Cancel, and Esc cancels the rename instead of
	running the page's Esc (Back).
-->
<script lang="ts">
	import { tick } from 'svelte';
	import { theme } from '$lib/stores/theme.svelte';
	import { Button, KeyScope, Pill, Row, Window, toast } from '$lib/wb';

	let renaming = $state<string | null>(null);
	let draft = $state('');
	let field: HTMLInputElement | undefined = $state();

	async function startRename(id: string) {
		renaming = id;
		draft = theme.nameOf(id);
		await tick();
		field?.select();
	}
	function saveRename() {
		if (!renaming) return;
		theme.rename(renaming, draft);
		renaming = null;
	}
	function cancelRename() {
		renaming = null;
	}

	function makeDefault(id: string) {
		theme.setDefault(id);
		toast.show(`${theme.nameOf(id)} is the default on this device`);
	}
</script>

<div id="themes">
	<Window title="Themes">
		{#snippet status()}On this device · {theme.overridden
				? `using ${theme.nameOf(theme.current)}, default ${theme.nameOf(theme.defaultId)}`
				: `using the default, ${theme.nameOf(theme.defaultId)}`}{/snippet}
		<p class="intro">
			Each theme is a whole layout of the app: its own frame, pages and look. Switch any time with the {theme.info.glyph} button beside ⚙; your pick stays until you
			switch again. The default is what this device starts on, and what “Reset to default” returns to.
		</p>

		<div class="list">
			{#each theme.list as t (t.id)}
				{@const inUse = t.id === theme.current}
				{@const isDefault = t.id === theme.defaultId}
				<Row cols="auto minmax(0,1fr) auto">
					<span class="swatch" data-theme={t.id} aria-hidden="true">
						<span class="sw-bar"></span>
						<span class="sw-body"><span class="sw-sel">{t.glyph}</span> Aa</span>
					</span>

					<span class="what">
						{#if renaming === t.id}
							<KeyScope
								keys={() => [
									{ key: 'Enter', label: 'Save', run: saveRename, inInput: true },
									{ key: 'Esc', label: 'Cancel', run: cancelRename }
								]}
							/>
							<input
								bind:this={field}
								bind:value={draft}
								maxlength="40"
								placeholder={t.name}
								aria-label="Name for the {t.name} theme"
							/>
							<small>Leave blank to go back to “{t.name}”.</small>
						{:else}
							<span class="name">
								{t.label}
								{#if t.label !== t.name}<small>({t.name})</small>{/if}
								{#if inUse}<Pill size="sm" variant="solid">in use</Pill>{/if}
								{#if isDefault}<Pill size="sm">default</Pill>{/if}
							</span>
							<small>{t.blurb}</small>
						{/if}
					</span>

					<span class="acts">
						{#if renaming === t.id}
							<Button small variant="default" onclick={saveRename}>Save</Button>
							<Button small onclick={cancelRename}>Cancel</Button>
						{:else}
							<Button small onclick={() => theme.use(t.id)} disabled={inUse}>Use</Button>
							<Button small onclick={() => makeDefault(t.id)} disabled={isDefault}>Make default</Button>
							<Button small onclick={() => startRename(t.id)} disabled={!!renaming}>Rename</Button>
						{/if}
					</span>
				</Row>
			{/each}
		</div>

		<div class="foot">
			<Button onclick={() => theme.resetToDefault()} disabled={!theme.overridden}>Reset to default</Button>
			<small>
				{theme.overridden
					? `Goes back to ${theme.nameOf(theme.defaultId)}.`
					: 'You are on the default.'}
			</small>
		</div>
	</Window>
</div>

<style>
	.intro {
		margin: 0;
		padding: 16px 20px;
		font-size: 14px;
	}
	.list {
		border-top: var(--line);
		border-bottom: var(--line);
	}
	.what {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 8px 0;
		min-width: 0;
	}
	.name {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	small {
		font-size: 14px;
	}
	.what input {
		width: 100%;
		max-width: 280px;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 8px;
	}

	/* A thumbnail of a window, drawn by the theme it previews: data-theme on the
	   swatch re-points the tokens inside it (see the note at the top of tokens.css). */
	.swatch {
		display: flex;
		flex-direction: column;
		width: 64px;
		height: 44px;
		margin: 8px 4px 8px 0;
		border: var(--line-w) solid var(--rule);
		border-radius: var(--radius-btn);
		overflow: hidden;
		background-color: var(--desk);
		background-image: var(--desk-image);
		background-size: 4px 4px;
		background-position:
			0 0,
			2px 2px;
	}
	.sw-bar {
		height: 9px;
		background: var(--head);
		background-image: var(--stripes);
		border-bottom: var(--line-w) solid var(--rule);
	}
	.sw-body {
		flex: 1;
		margin: 4px 6px 6px;
		padding: 0 4px;
		display: flex;
		align-items: center;
		gap: 4px;
		background: var(--paper);
		color: var(--ink);
		border: var(--line-w) solid var(--rule);
		border-radius: calc(var(--radius-win) / 2);
		font-family: var(--font-ui);
		font-size: 12px;
		line-height: 1;
	}
	.sw-sel {
		padding: 0 2px;
		background: var(--sel-bg);
		color: var(--sel-fg);
	}

	.foot {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		padding: 14px 20px 16px;
	}
</style>
