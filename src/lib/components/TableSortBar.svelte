<script lang="ts">
	import type { SortColumn, SortState } from '$lib/utils/tableSort';

	let {
		columns,
		sort = $bindable()
	}: { columns: SortColumn[]; sort: SortState } = $props();

	function pick(key: string) {
		sort = { key, dir: columns.find((column) => column.key === key)?.dir ?? 'asc' };
	}
</script>

<!-- The card layout in a narrow container hides thead, so sorting gets its own
     control there. Matches the tables' @container breakpoint. -->
<div class="sort-bar">
	<span class="sort-bar-label">Sort</span>
	<select aria-label="Sort column" value={sort.key} onchange={(e) => pick(e.currentTarget.value)}>
		{#each columns as column (column.key)}
			<option value={column.key}>{column.label}</option>
		{/each}
	</select>
	<button
		type="button"
		class="small"
		aria-label={sort.dir === 'asc' ? 'Sort descending' : 'Sort ascending'}
		onclick={() => (sort = { key: sort.key, dir: sort.dir === 'asc' ? 'desc' : 'asc' })}
	>
		{sort.dir === 'asc' ? '▲' : '▼'}
	</button>
</div>

<style>
	.sort-bar {
		display: none;
		align-items: center;
		gap: 10px;
		padding: 8px 14px;
		border-bottom: var(--line);
		background: var(--head);
	}
	.sort-bar-label {
		font-family: var(--font-ui);
		font-size: var(--text-label);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.sort-bar select {
		flex: 1;
	}

	@container kc-table (max-width: 640px) {
		.sort-bar {
			display: flex;
		}
	}
</style>
