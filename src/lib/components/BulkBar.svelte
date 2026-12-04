<script lang="ts" module>
	/**
	 * Runs one request per id, a few at a time, and says how many failed and why.
	 * Doesn't stop at the first failure: the rest still go through.
	 */
	export async function runBulk(
		ids: number[],
		run: (id: number) => Promise<unknown>,
		concurrency = 4
	): Promise<{ done: number[]; failed: { id: number; reason: string }[] }> {
		const done: number[] = [];
		const failed: { id: number; reason: string }[] = [];
		const queue = [...ids];
		async function worker() {
			for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
				try {
					await run(id);
					done.push(id);
				} catch (err) {
					failed.push({ id, reason: err instanceof Error ? err.message : 'Request failed.' });
				}
			}
		}
		await Promise.all(Array.from({ length: Math.min(concurrency, ids.length) }, worker));
		return { done, failed };
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	// Sticks to the top of the page while anything is selected, with the
	// actions that apply to every selected row.

	let {
		count,
		shown,
		itemLabel,
		busy = false,
		onselectall,
		onclear,
		children
	}: {
		count: number;
		/** How many rows the filters show, for "Select all". */
		shown: number;
		itemLabel: string;
		busy?: boolean;
		onselectall: () => void;
		onclear: () => void;
		children: Snippet;
	} = $props();
</script>

{#if count > 0}
	<div class="bulk-bar" role="toolbar" aria-label="Selected {itemLabel}">
		<span class="count">{count} selected</span>
		{#if count < shown}
			<button type="button" class="link" onclick={onselectall} disabled={busy}>Select all {shown}</button>
		{/if}
		<button type="button" class="link" onclick={onclear} disabled={busy}>Clear</button>
		<div class="actions">
			{@render children()}
		</div>
	</div>
{/if}

<style>
	/* Inverted strip that sticks under the menu bar while rows are checked. */
	.bulk-bar {
		position: sticky;
		top: 36px;
		z-index: 5;
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px 16px;
		padding: 8px 14px;
		background: var(--sel-bg);
		color: var(--sel-fg);
		border-bottom: var(--line);
		font-family: var(--font-ui);
	}
	.count {
		font-weight: 700;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-left: auto;
	}
	.actions :global(button),
	.actions :global(select) {
		width: auto;
	}
	.actions :global(button) {
		padding: 1px 12px;
		font-size: 15px;
	}
	.actions :global(select) {
		padding-top: 2px;
		padding-bottom: 2px;
		font-size: 15px;
	}
	button.link {
		padding: 0;
		border: 0;
		border-radius: 0;
		background: none;
		box-shadow: none;
		color: inherit;
		font-size: 15px;
		font-weight: 400;
		text-decoration: underline;
	}
	button.link:hover:not(:disabled) {
		background: none;
		color: inherit;
	}
</style>
