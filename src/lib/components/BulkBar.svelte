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
	.bulk-bar {
		position: sticky;
		top: 0.5rem;
		z-index: 5;
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem 0.9rem;
		margin-bottom: 1rem;
		padding: 0.55rem 0.8rem;
		background: var(--bg-elevated);
		border: 1px solid var(--accent);
		border-radius: var(--radius);
		box-shadow: 0 4px 16px rgb(0 0 0 / 0.25);
	}
	.count {
		font-weight: 600;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-left: auto;
	}
	.actions :global(button),
	.actions :global(select) {
		padding: 0.3rem 0.7rem;
		font-size: 0.85rem;
		width: auto;
	}
	button.link {
		background: none;
		border: 0;
		padding: 0;
		color: var(--accent);
		font-size: 0.85rem;
		cursor: pointer;
	}
</style>
