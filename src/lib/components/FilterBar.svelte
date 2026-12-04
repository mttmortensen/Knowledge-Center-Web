<script lang="ts">
	import { ANY, type FilterSelect } from '$lib/utils/tableFilter';
	import { Button } from '$lib/wb';

	let {
		search = $bindable(''),
		values = $bindable({}),
		selects = [],
		placeholder = 'Search…',
		searchLabel = 'Search',
		shown,
		total,
		itemLabel = 'items'
	}: {
		search?: string;
		/** Select key -> chosen value. The page owns it; this mutates it in place. */
		values?: Record<string, string>;
		selects?: FilterSelect[];
		placeholder?: string;
		searchLabel?: string;
		/** Row counts for the summary line. Omit to hide it. */
		shown?: number;
		total?: number;
		itemLabel?: string;
	} = $props();

	const active = $derived(
		search.trim() !== '' || selects.some((select) => (values[select.key] ?? ANY) !== ANY)
	);

	/** For the page's Esc = Clear filters (via bind:this). */
	export function isActive() {
		return active;
	}
	export function clear() {
		search = '';
		for (const select of selects) values[select.key] = ANY;
	}
</script>

<div class="filter-bar">
	<div class="filter-row">
		<span class="search">
			<span class="glyph" aria-hidden="true">⌕</span>
			<input type="search" {placeholder} aria-label={searchLabel} bind:value={search} />
		</span>
		{#each selects as select (select.key)}
			<select
				class="filter-select"
				aria-label={select.label}
				value={values[select.key] ?? ANY}
				onchange={(e) => (values[select.key] = e.currentTarget.value)}
			>
				<option value={ANY}>{select.allLabel ?? `All ${select.label.toLowerCase()}`}</option>
				{#each select.options as option (option.value)}
					<option value={option.value}>{option.label}</option>
				{/each}
			</select>
		{/each}
		<Button onclick={clear} disabled={!active}>Clear</Button>
	</div>
	{#if active && shown !== undefined && total !== undefined}
		<p class="filter-count">Showing {shown} of {total} {itemLabel}</p>
	{/if}
</div>

<style>
	/* A strip at the top of a list window: search takes the slack, the
	   dropdowns keep their content width until the row wraps. */
	.filter-bar {
		padding: 0 14px 12px;
	}
	.filter-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	.search {
		flex: 1 1 220px;
		min-width: 0;
		position: relative;
	}
	.search .glyph {
		position: absolute;
		left: 10px;
		top: 50%;
		transform: translateY(-50%);
		font-family: var(--font-ui);
		pointer-events: none;
	}
	.search input {
		padding-left: 30px;
	}
	.filter-select {
		flex: 0 1 auto;
		width: auto;
		min-width: 160px;
	}
	.filter-count {
		margin: 8px 0 0;
		font-family: var(--font-ui);
		font-size: var(--text-label);
	}

	@media (max-width: 560px) {
		.search,
		.filter-select,
		.filter-row :global(button) {
			flex: 1 1 100%;
			width: 100%;
		}
	}
</style>
