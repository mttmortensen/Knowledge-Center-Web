<script lang="ts">
	import { toggleSort, type SortDirection, type SortState } from '$lib/utils/tableSort';

	let {
		label,
		sortKey,
		sort = $bindable(),
		dir = 'asc',
		align = 'left'
	}: {
		label: string;
		sortKey: string;
		sort: SortState;
		/** Direction applied the first time this column is picked. */
		dir?: SortDirection;
		align?: 'left' | 'right';
	} = $props();

	const active = $derived(sort.key === sortKey);
</script>

<button
	type="button"
	class="sort-header"
	class:active
	class:right={align === 'right'}
	onclick={() => (sort = toggleSort(sort, sortKey, dir))}
>
	<span class="label">{label}</span>
	<span class="arrow" aria-hidden="true">{active ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
</button>

<style>
	/* Fills the th so the whole header cell is the hit target; the table sets
	   `th { padding: 0 }` and this button carries the cell padding. */
	.sort-header {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		gap: 6px;
		width: 100%;
		padding: 5px 14px;
		border: 0;
		border-radius: 0;
		background: none;
		box-shadow: none;
		color: inherit;
		font: inherit;
		letter-spacing: inherit;
		text-transform: inherit;
		text-align: left;
	}
	.sort-header.right {
		justify-content: flex-end;
	}
	.sort-header:hover:not(:disabled) {
		background: var(--desk);
		color: inherit;
	}
	.sort-header:active:not(:disabled) {
		transform: none;
	}
	.sort-header.active {
		font-weight: 700;
	}
	.label {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.arrow {
		flex-shrink: 0;
	}
</style>
