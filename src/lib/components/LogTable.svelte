<script lang="ts" module>
	import type { LogEntry } from '$lib/types/api';
	import { comicTitle } from '$lib/utils/comicTitle';
	import { sortRows, type SortColumn, type SortState, type SortValue } from '$lib/utils/tableSort';

	export const logSortColumns: SortColumn[] = [
		{ key: 'entry', label: 'Entry' },
		{ key: 'tags', label: 'Tags' },
		{ key: 'date', label: 'Date', dir: 'desc' }
	];

	export const defaultLogSort: SortState = { key: 'date', dir: 'desc' };

	function preview(content: string): string {
		const plain = content.replace(/[#*_`>-]/g, '').trim();
		return plain.length > 100 ? `${plain.slice(0, 100)}…` : plain;
	}

	function entryLabel(log: LogEntry): string {
		return log.Title || preview(log.Content) || comicTitle(log.LogId);
	}

	function logSortValue(log: LogEntry, key: string): SortValue {
		switch (key) {
			case 'entry':
				return entryLabel(log);
			case 'tags':
				return log.Tags.map((tag) => tag.Name).join(', ');
			default:
				return new Date(log.EntryDate).getTime();
		}
	}

	/** Exported so a paginated page can sort the full list before slicing it. */
	export function sortLogs(logs: LogEntry[], sort: SortState): LogEntry[] {
		return sortRows(logs, sort, logSortValue);
	}
</script>

<script lang="ts">
	import { goto } from '$app/navigation';
	import SortHeader from './SortHeader.svelte';
	import TableSortBar from './TableSortBar.svelte';
	import { ariaSort } from '$lib/utils/tableSort';
	import { Pill } from '$lib/wb';

	let { logs, sort = $bindable(defaultLogSort) }: { logs: LogEntry[]; sort?: SortState } = $props();

	const rows = $derived(sortLogs(logs, sort));
</script>

<div class="table-wrap">
	<TableSortBar columns={logSortColumns} bind:sort />

	<table class="kc-table">
		<thead>
			<tr>
				<th aria-sort={ariaSort(sort, 'entry')}>
					<SortHeader label="Entry" sortKey="entry" bind:sort />
				</th>
				<th class="col-tags" aria-sort={ariaSort(sort, 'tags')}>
					<SortHeader label="Tags" sortKey="tags" bind:sort />
				</th>
				<th class="fit" aria-sort={ariaSort(sort, 'date')}>
					<SortHeader label="Date" sortKey="date" dir="desc" align="right" bind:sort />
				</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as log (log.LogId)}
				<tr onclick={() => goto(`/logs/${log.LogId}`)}>
					<td class="col-entry main">
						<a class:untitled={!log.Title} href="/logs/{log.LogId}">{entryLabel(log)}</a>
					</td>
					<td class="col-tags" data-label={log.Tags.length ? 'Tags' : undefined}>
						{#if log.Tags.length > 0}
							<span class="tag-row">
								{#each log.Tags as tag (tag.TagId)}<Pill size="sm">{tag.Name}</Pill>{/each}
							</span>
						{/if}
					</td>
					<td class="num" data-label="Date">{new Date(log.EntryDate).toLocaleDateString()}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.col-entry {
		max-width: 0;
	}
	/* An untitled log shows the start of its text: in the reading face. */
	.col-entry a.untitled {
		font-family: var(--font-read);
		font-size: 13px;
	}
	.col-tags {
		width: 34%;
	}
	.tag-row {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	@container kc-table (max-width: 640px) {
		.col-entry {
			max-width: none;
		}
		.col-tags {
			width: 100%;
		}
	}
</style>
