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

	let {
		actions,
		showNode = false,
		compact = false,
		sort = $bindable(defaultActionSort),
		selected = null
	}: {
		actions: ActionRow[];
		showNode?: boolean;
		/** Two columns for a narrow container: the node title moves under the
		 *  action text, the status pill under the date. */
		compact?: boolean;
		sort?: SortState;
		/** Shows a checkbox per row; checked rows' ids are kept here. Not in compact mode. */
		selected?: SvelteSet<number> | null;
	} = $props();

	const rows = $derived(sortActions(actions, sort));

	function statusLabel(status: string): string {
		return status === 'Completed' ? 'Closed' : status;
	}
</script>

<!-- container-type here so the tables below switch to their card layout
     on the width of their container, not the viewport — ActionTable also lives
     in the dashboard's narrow sidebar card. -->
<div class="table-wrap" class:compact>
	{#if !compact}
		<TableSortBar columns={actionSortColumns(showNode)} bind:sort />
	{/if}

	<table class="action-table" class:compact>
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
				<th class="col-action" aria-sort={ariaSort(sort, 'action')}>
					<SortHeader label="Action" sortKey="action" bind:sort />
				</th>
				{#if showNode && !compact}
					<th class="col-node" aria-sort={ariaSort(sort, 'node')}>
						<SortHeader label="Knowledge Node" sortKey="node" bind:sort />
					</th>
				{/if}
				{#if !compact}
					<th class="col-status" aria-sort={ariaSort(sort, 'status')}>
						<SortHeader label="Status" sortKey="status" bind:sort />
					</th>
				{/if}
				<th class="col-date" aria-sort={ariaSort(sort, 'date')}>
					<SortHeader label="Date" sortKey="date" dir="desc" align="right" bind:sort />
				</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as action (action.Id)}
				<tr onclick={() => goto(`/actions/${action.Id}`)}>
					{#if compact}
						<td class="col-action">
							<a href="/actions/{action.Id}">{action.ActionText}</a>
							{#if showNode}
								<a
									href="/nodes/{action.KnowledgeNodeId}"
									onclick={(e) => e.stopPropagation()}
									class="node-line">{action.KnowledgeNodeTitle}</a
								>
							{/if}
						</td>
						<td class="col-date">
							<span class="muted"
								>{new Date(action.CompletedAt ?? action.CreatedAt).toLocaleDateString()}</span
							>
							<span
								class="tag-pill"
								class:open={action.Status === 'Open'}
								class:completed={action.Status === 'Completed'}
							>
								{statusLabel(action.Status)}
							</span>
						</td>
					{:else}
					{#if selected}
						<td class="col-select" data-label="Select" onclick={(e) => e.stopPropagation()}>
							<input
								type="checkbox"
								aria-label="Select {action.ActionText}"
								checked={selected.has(action.Id)}
								onchange={(e) => (e.currentTarget.checked ? selected.add(action.Id) : selected.delete(action.Id))}
							/>
						</td>
					{/if}
						<td class="col-action">
							<a href="/actions/{action.Id}">{action.ActionText}</a>
						</td>
						{#if showNode}
							<td class="col-node" data-label="Knowledge Node">
								<a
									href="/nodes/{action.KnowledgeNodeId}"
									onclick={(e) => e.stopPropagation()}
									class="muted">{action.KnowledgeNodeTitle}</a
								>
							</td>
						{/if}
						<td class="col-status" data-label="Status">
							<span
								class="tag-pill"
								class:open={action.Status === 'Open'}
								class:completed={action.Status === 'Completed'}
							>
								{statusLabel(action.Status)}
							</span>
						</td>
						<td class="col-date muted" data-label="Date">
							{new Date(action.CompletedAt ?? action.CreatedAt).toLocaleDateString()}
						</td>
					{/if}
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.table-wrap {
		container: kc-table / inline-size;
	}
	/* The compact layout is built for a narrow container, so it opts out of the
	   card fallback below by not being a query container at all — the
	   `@container kc-table` rules then have nothing to match against. */
	.table-wrap.compact {
		container-type: normal;
	}
	.action-table {
		width: 100%;
		border-collapse: collapse;
		table-layout: fixed;
	}
	.action-table th {
		text-align: left;
		font-size: 0.8rem;
		color: var(--text-muted);
		font-weight: 600;
		/* No padding: the SortHeader button inside fills the cell and carries it. */
		padding: 0;
		border-bottom: 1px solid var(--border);
	}
	.action-table td {
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid var(--border);
		vertical-align: middle;
	}
	.action-table tbody tr {
		cursor: pointer;
	}
	.action-table tbody tr:hover {
		background: var(--bg-hover);
	}
	/* col-action has no explicit width: with table-layout:fixed, it's the only
	   column without one, so it absorbs whatever space the others don't claim. */
	.col-action a {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--text);
	}
	.col-action a:hover {
		text-decoration: none;
	}
	.col-select {
		width: 2.25rem;
		padding-left: 0.5rem !important;
		padding-right: 0 !important;
		text-align: center;
	}
	th.col-select {
		padding: 0 0 0 0.5rem;
	}
	.col-select input {
		width: auto;
		margin: 0;
		cursor: pointer;
	}
	.col-node {
		width: 160px;
	}
	.col-node a {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.col-status {
		width: 110px;
	}
	.col-date {
		width: 90px;
		white-space: nowrap;
		text-align: right;
	}

	/* Compact: two columns, each stacking a second muted line, so the whole
	   table fits a sidebar card that can't seat four columns. */
	.action-table.compact {
		table-layout: auto;
	}
	.action-table.compact .col-action {
		max-width: 0;
	}
	.action-table.compact .col-action a {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.action-table.compact .node-line {
		color: var(--text-muted);
		font-size: 0.8rem;
		margin-top: 0.15rem;
	}
	.action-table.compact .col-date {
		width: 1%;
		padding-left: 1rem;
		text-align: right;
		vertical-align: top;
	}
	.action-table.compact .col-date .muted {
		display: block;
	}
	.action-table.compact .col-date .tag-pill {
		margin-top: 0.25rem;
	}

	@container kc-table (max-width: 640px) {
		.action-table thead {
			display: none;
		}
		.action-table,
		.action-table tbody,
		.action-table tr,
		.action-table td {
			display: block;
			width: 100%;
		}
		.action-table tr {
			border: 1px solid var(--border);
			border-radius: var(--radius);
			padding: 0.75rem 0.85rem;
			margin-bottom: 0.6rem;
		}
		.action-table td {
			border-bottom: none;
			padding: 0.3rem 0;
		}
		.col-action {
			padding-bottom: 0.5rem !important;
			border-bottom: 1px solid var(--border) !important;
			margin-bottom: 0.35rem;
		}
		.col-action a {
			white-space: normal;
			overflow: visible;
			font-weight: 600;
		}
		.action-table td:not(.col-action) {
			display: flex;
			align-items: center;
			justify-content: space-between;
			text-align: left;
			gap: 0.75rem;
		}
		.col-node {
			/* Flex items don't shrink below their content's min-content width by
			   default — without this, a long nowrap node title (from the desktop
			   ellipsis rule) forces the whole card, and the grid track it sits
			   in, wider than the viewport. */
			min-width: 0;
		}
		.col-node a {
			white-space: normal;
			overflow: visible;
			text-align: right;
		}
		.action-table td::before {
			content: attr(data-label);
			font-size: 0.75rem;
			color: var(--text-muted);
			font-weight: 600;
			flex-shrink: 0;
		}
	}
</style>
