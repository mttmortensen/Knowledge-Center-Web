<script lang="ts" module>
	import type { ActionItem } from '$lib/types/api';
	import { sortRows, type SortColumn, type SortState, type SortValue } from '$lib/utils/tableSort';

	export type ActionRow = ActionItem & { KnowledgeNodeTitle?: string };

	export const defaultActionSort: SortState = { key: 'date', dir: 'desc' };

	/** Sorting by status descending puts Open above Closed. */
	export const openFirstActionSort: SortState = { key: 'status', dir: 'desc' };

	export function actionSortColumns(showNode: boolean): SortColumn[] {
		return [
			{ key: 'action', label: 'Action' },
			...(showNode ? [{ key: 'node', label: 'Knowledge Node' }] : []),
			{ key: 'status', label: 'Status' },
			{ key: 'date', label: 'Date', dir: 'desc' as const }
		];
	}

	function actionSortValue(action: ActionRow, key: string): SortValue {
		switch (key) {
			case 'action':
				return action.ActionText;
			case 'node':
				return action.KnowledgeNodeTitle ?? '';
			case 'status':
				return action.Status;
			default:
				return new Date(action.CompletedAt ?? action.CreatedAt).getTime();
		}
	}

	/** Exported so a paginated page can sort the full list before slicing it. */
	export function sortActions(actions: ActionRow[], sort: SortState): ActionRow[] {
		return sortRows(actions, sort, actionSortValue);
	}
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import SortHeader from './SortHeader.svelte';
	import TableSortBar from './TableSortBar.svelte';
	import { ariaSort } from '$lib/utils/tableSort';
	import type { SvelteSet } from 'svelte/reactivity';
	import { Pill } from '$lib/wb';

	let {
		actions,
		showNode = false,
		sort = $bindable(defaultActionSort),
		selected = null
	}: {
		actions: ActionRow[];
		showNode?: boolean;
		sort?: SortState;
		/** Shows a checkbox per row; checked rows' ids are kept here. */
		selected?: SvelteSet<number> | null;
	} = $props();

	const rows = $derived(sortActions(actions, sort));

	function statusLabel(status: string): string {
		return status === 'Completed' ? 'Closed' : status;
	}
</script>

<div class="table-wrap">
	<TableSortBar columns={actionSortColumns(showNode)} bind:sort />

	<table class="kc-table">
		<thead>
			<tr>
				{#if selected}
					<th class="col-select">
						<input
							type="checkbox"
							aria-label="Select all in this table"
							checked={rows.length > 0 && rows.every((r) => selected.has(r.Id))}
							{@attach (el) => {
								el.indeterminate = rows.some((r) => selected.has(r.Id)) && !rows.every((r) => selected.has(r.Id));
							}}
							onchange={(e) => {
								for (const r of rows) {
									if (e.currentTarget.checked) selected.add(r.Id);
									else selected.delete(r.Id);
								}
							}}
						/>
					</th>
				{/if}
				<th aria-sort={ariaSort(sort, 'action')}>
					<SortHeader label="Action" sortKey="action" bind:sort />
				</th>
				{#if showNode}
					<th class="col-node" aria-sort={ariaSort(sort, 'node')}>
						<SortHeader label="Knowledge Node" sortKey="node" bind:sort />
					</th>
				{/if}
				<th class="fit" aria-sort={ariaSort(sort, 'status')}>
					<SortHeader label="Status" sortKey="status" bind:sort />
				</th>
				<th class="fit" aria-sort={ariaSort(sort, 'date')}>
					<SortHeader label="Date" sortKey="date" dir="desc" align="right" bind:sort />
				</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as action (action.Id)}
				<tr onclick={() => goto(`/actions/${action.Id}`)}>
					{#if selected}
						<td class="col-select" onclick={(e) => e.stopPropagation()}>
							<input
								type="checkbox"
								aria-label="Select {action.ActionText}"
								checked={selected.has(action.Id)}
								onchange={(e) => (e.currentTarget.checked ? selected.add(action.Id) : selected.delete(action.Id))}
							/>
						</td>
					{/if}
					<td class="col-action main"><a href="/actions/{action.Id}">{action.ActionText}</a></td>
					{#if showNode}
						<td class="col-node" data-label="Knowledge Node">
							<a href="/nodes/{action.KnowledgeNodeId}" onclick={(e) => e.stopPropagation()}
								>{action.KnowledgeNodeTitle}</a
							>
						</td>
					{/if}
					<td class="fit" data-label="Status">
						<Pill size="sm" status={statusLabel(action.Status)}>{statusLabel(action.Status)}</Pill>
					</td>
					<td class="num" data-label="Date">
						{new Date(action.CompletedAt ?? action.CreatedAt).toLocaleDateString()}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.col-action {
		max-width: 0;
	}
	.col-node {
		width: 28%;
		max-width: 0;
		font-size: 15px;
	}
	.col-node a {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	@container kc-table (max-width: 640px) {
		.col-action,
		.col-node {
			max-width: none;
		}
	}
</style>
