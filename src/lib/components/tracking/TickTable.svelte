<script lang="ts">
	import { ticksApi } from '$lib/api/ticks';
	import { auth } from '$lib/stores/auth.svelte';
	import { timer } from '$lib/stores/timer.svelte';
	import { formatSeconds, humanDuration } from '$lib/tracking/format';
	import type { Tick } from '$lib/types/api';
	import Pagination from '$lib/components/Pagination.svelte';

	/** A Tick history, newest first. `showNode` adds the node and domain columns. */
	let {
		ticks,
		showNode = false,
		pageSize = 10
	}: { ticks: Tick[]; showNode?: boolean; pageSize?: number } = $props();

	let page = $state(1);
	let error = $state('');
	const totalPages = $derived(Math.max(1, Math.ceil(ticks.length / pageSize)));
	const rows = $derived(ticks.slice((page - 1) * pageSize, page * pageSize));

	// A reload can shrink the list under the current page.
	$effect(() => {
		if (page > totalPages) page = totalPages;
	});

	async function remove(tick: Tick) {
		if (!confirm(`Delete this ${formatSeconds(tick.ActualSeconds)} Tick?`)) return;
		error = '';
		try {
			await ticksApi.delete(tick.TickId);
			timer.changed();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to delete the Tick.';
		}
	}
</script>

{#if error}
	<div class="error-banner">{error}</div>
{/if}

<div class="table-wrap">
	<table class="tick-table">
		<thead>
			<tr>
				<th>When</th>
				{#if showNode}<th>Knowledge Node</th>{/if}
				<th class="n">Ran</th>
				<th class="n">Set</th>
				<th>Result</th>
				<th>Note</th>
				<th class="actions"><span class="sr-only">Delete</span></th>
			</tr>
		</thead>
		<tbody>
			{#each rows as tick (tick.TickId)}
				<tr>
					<td class="when" data-label="When">
						{new Date(tick.EndedAt).toLocaleString(undefined, {
							month: 'short',
							day: 'numeric',
							hour: 'numeric',
							minute: '2-digit'
						})}
					</td>
					{#if showNode}
						<td class="node" data-label="Node">
							<a href="/nodes/{tick.NodeId}">{tick.NodeTitle}</a>
							<small class="muted">{tick.DomainName}</small>
						</td>
					{/if}
					<td class="n" data-label="Ran" title={humanDuration(tick.ActualSeconds)}>
						<b>{formatSeconds(tick.ActualSeconds)}</b>
					</td>
					<td class="n muted" data-label="Set" title={humanDuration(tick.PlannedSeconds)}>
						{formatSeconds(tick.PlannedSeconds)}
					</td>
					<td data-label="Result">
						<span class="tag-pill" class:completed={tick.Completed} class:early={!tick.Completed}>
							{tick.Completed ? 'Completed' : 'Stopped early'}
						</span>
					</td>
					<td class="note muted" data-label="Note">{tick.Note ?? ''}</td>
					<td class="actions">
						<button
							class="small"
							onclick={() => remove(tick)}
							disabled={auth.isDemo}
							aria-label="Delete Tick">Delete</button
						>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<Pagination bind:page {totalPages} totalItems={ticks.length} itemLabel="Ticks" />

<style>
	.table-wrap {
		container: kc-ticks / inline-size;
	}
	.tick-table {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	.tick-table th {
		text-align: left;
		font-size: 0.8rem;
		color: var(--text-muted);
		font-weight: 600;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid var(--border);
	}
	.tick-table td {
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid var(--border);
		vertical-align: middle;
	}
	.n {
		text-align: right !important;
		white-space: nowrap;
	}
	.when {
		white-space: nowrap;
	}
	.node {
		max-width: 0;
		width: 30%;
	}
	.node a,
	.node small {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.note {
		overflow-wrap: anywhere;
	}
	.actions {
		width: 1%;
		text-align: right;
	}
	.tag-pill.early {
		color: var(--warning);
		border-color: var(--warning);
	}
	button.small {
		padding: 0.25rem 0.6rem;
		font-size: 0.8rem;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}

	@container kc-ticks (max-width: 640px) {
		.tick-table thead {
			display: none;
		}
		.tick-table,
		.tick-table tbody,
		.tick-table tr,
		.tick-table td {
			display: block;
			width: 100%;
			max-width: none;
		}
		.tick-table tr {
			border: 1px solid var(--border);
			border-radius: var(--radius);
			padding: 0.6rem 0.85rem;
			margin-bottom: 0.6rem;
		}
		.tick-table td {
			border-bottom: none;
			padding: 0.25rem 0;
			display: flex;
			justify-content: space-between;
			gap: 0.75rem;
			text-align: left !important;
		}
		.tick-table td[data-label]::before {
			content: attr(data-label);
			font-size: 0.75rem;
			color: var(--text-muted);
			font-weight: 600;
			flex-shrink: 0;
		}
		.node a,
		.node small {
			white-space: normal;
		}
		.tick-table td.note:empty {
			display: none;
		}
	}
</style>
