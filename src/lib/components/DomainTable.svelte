<script lang="ts" module>
	import type { Domain } from '$lib/types/api';
	import { sortRows, type SortColumn, type SortState, type SortValue } from '$lib/utils/tableSort';
	import { displayStatus } from '$lib/utils/tableFilter';

	export const domainSortColumns: SortColumn[] = [
		{ key: 'name', label: 'Name' },
		{ key: 'description', label: 'Description' },
		{ key: 'nodes', label: 'Nodes', dir: 'desc' },
		{ key: 'status', label: 'Status' },
		{ key: 'updated', label: 'Updated', dir: 'desc' }
	];

	export const defaultDomainSort: SortState = { key: 'name', dir: 'asc' };

	function domainSortValue(
		domain: Domain,
		key: string,
		nodeCounts: Map<number, number>
	): SortValue {
		switch (key) {
			case 'name':
				return domain.DomainName;
			case 'description':
				return domain.DomainDescription;
			case 'nodes':
				return nodeCounts.get(domain.DomainId) ?? 0;
			case 'status':
				return displayStatus(domain, domain.DomainStatus);
			default:
				return new Date(domain.LastUpdated).getTime();
		}
	}
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import SortHeader from './SortHeader.svelte';
	import TableSortBar from './TableSortBar.svelte';
	import { ariaSort } from '$lib/utils/tableSort';
	import RolePill from './seasons/RolePill.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';
	import { Pill } from '$lib/wb';

	let {
		domains,
		nodeCounts,
		sort = $bindable(defaultDomainSort)
	}: { domains: Domain[]; nodeCounts: Map<number, number>; sort?: SortState } = $props();

	const rows = $derived(
		sortRows(domains, sort, (domain, key) => domainSortValue(domain, key, nodeCounts))
	);
</script>

<div class="table-wrap">
	<TableSortBar columns={domainSortColumns} bind:sort />

	<table class="kc-table">
		<thead>
			<tr>
				<th class="col-name" aria-sort={ariaSort(sort, 'name')}>
					<SortHeader label="Name" sortKey="name" bind:sort />
				</th>
				<th aria-sort={ariaSort(sort, 'description')}>
					<SortHeader label="Description" sortKey="description" bind:sort />
				</th>
				<th class="num" aria-sort={ariaSort(sort, 'nodes')}>
					<SortHeader label="Nodes" sortKey="nodes" dir="desc" align="right" bind:sort />
				</th>
				{#if currentSeason.season}
					<th class="fit plain">This season</th>
				{/if}
				<th class="fit" aria-sort={ariaSort(sort, 'status')}>
					<SortHeader label="Status" sortKey="status" bind:sort />
				</th>
				<th class="fit" aria-sort={ariaSort(sort, 'updated')}>
					<SortHeader label="Updated" sortKey="updated" dir="desc" align="right" bind:sort />
				</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as domain (domain.DomainId)}
				<tr onclick={() => goto(`/domains/${domain.DomainId}`)}>
					<td class="col-name main"><a href="/domains/{domain.DomainId}">{domain.DomainName}</a></td>
					<td class="col-description read" data-label="Description">{domain.DomainDescription}</td>
					<td class="num" data-label="Knowledge Nodes">{nodeCounts.get(domain.DomainId) ?? 0}</td>
					{#if currentSeason.season}
						{@const role = domain.IsArchived ? null : currentSeason.roleOf(domain.DomainId)}
						<td class="fit" data-label="This season"
							>{#if domain.IsArchived}—{:else}<RolePill role={role ?? 'Resting'} size="sm" />{/if}</td
						>
					{/if}
					<td class="fit" data-label="Status">
						<Pill size="sm" variant={domain.IsArchived ? 'grey' : domain.DomainStatus === 'Active' ? 'outline' : 'dashed'}
							>{displayStatus(domain, domain.DomainStatus)}</Pill
						>
					</td>
					<td class="num" data-label="Updated">{new Date(domain.LastUpdated).toLocaleDateString()}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.col-name {
		width: 26%;
		max-width: 0;
		font-weight: 600;
	}
	.col-description {
		max-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	@container kc-table (max-width: 640px) {
		.col-name,
		.col-description {
			max-width: none;
			white-space: normal;
		}
	}
</style>
