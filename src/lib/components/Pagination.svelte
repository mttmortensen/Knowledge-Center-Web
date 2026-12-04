<script lang="ts">
	let {
		page = $bindable(1),
		totalPages,
		totalItems,
		itemLabel = 'items'
	}: {
		page: number;
		totalPages: number;
		totalItems: number;
		itemLabel?: string;
	} = $props();
</script>

{#if totalPages > 1}
	<div class="pager">
		<span>Page {page} of {totalPages} · {totalItems} {itemLabel}</span>
		<div class="pager-buttons">
			<button type="button" class="small" onclick={() => (page = Math.max(1, page - 1))} disabled={page === 1}>
				◂ Previous
			</button>
			<button
				type="button"
				class="small"
				onclick={() => (page = Math.min(totalPages, page + 1))}
				disabled={page === totalPages}
			>
				Next ▸
			</button>
		</div>
	</div>
{/if}

<style>
	.pager {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 12px;
		padding: 8px 14px;
		border-top: var(--line);
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.pager-buttons {
		display: flex;
		gap: 10px;
	}
</style>
