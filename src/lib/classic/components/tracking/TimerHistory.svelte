<script lang="ts">
	import { trackingApi } from '$lib/api/tracking';
	import { auth } from '$lib/stores/auth.svelte';
	import { timer } from '$lib/stores/timer.svelte';
	import { formatMinutes, humanDuration } from '$lib/tracking/format';
	import type { TrackingSession } from '$lib/types/api';
	import Pagination from '$lib/classic/components/Pagination.svelte';

	/** Saved timers, newest first. `showNode` adds the node and domain column. */
	let {
		sessions,
		showNode = false,
		pageSize = 10
	}: { sessions: TrackingSession[]; showNode?: boolean; pageSize?: number } = $props();

	let page = $state(1);
	let error = $state('');
	const totalPages = $derived(Math.max(1, Math.ceil(sessions.length / pageSize)));
	const rows = $derived(sessions.slice((page - 1) * pageSize, page * pageSize));

	// A reload can shrink the list under the current page.
	$effect(() => {
		if (page > totalPages) page = totalPages;
	});

	const ranToZero = (s: TrackingSession) => s.FocusedSeconds >= s.PlannedMinutes * 60;

	async function remove(s: TrackingSession) {
		if (!confirm(`Delete this ${formatMinutes(s.FocusedSeconds)} timer? The Tick it made when it was saved goes too.`)) return;
		error = '';
		try {
			await trackingApi.deleteSession(s.SessionId);
			timer.changed();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to delete the timer.';
		}
	}
</script>

{#if error}
	<div class="error-banner">{error}</div>
{/if}

<div class="table-wrap">
	<table class="timer-table">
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
			{#each rows as s (s.SessionId)}
				<tr>
					<td class="when" data-label="When">
						{new Date(s.EndedAt ?? s.StartedAt).toLocaleString(undefined, {
							month: 'short',
							day: 'numeric',
							hour: 'numeric',
							minute: '2-digit'
						})}
					</td>
					{#if showNode}
						<td class="node" data-label="Node">
							<a href="/nodes/{s.NodeId}">{s.NodeTitle}</a>
							<small class="muted">{s.DomainName}</small>
						</td>
					{/if}
					<td class="n" data-label="Ran" title={humanDuration(s.FocusedSeconds)}>
						<b>{formatMinutes(s.FocusedSeconds)}</b>
					</td>
					<td class="n muted" data-label="Set" title={humanDuration(s.PlannedMinutes * 60)}>
						{formatMinutes(s.PlannedMinutes * 60)}
					</td>
					<td data-label="Result">
						<span class="tag-pill" class:completed={ranToZero(s)} class:early={!ranToZero(s)}>
							{ranToZero(s) ? 'Ran to zero' : 'Stopped early'}
						</span>
					</td>
					<td class="note muted" data-label="Note">{s.Note ?? ''}</td>
					<td class="actions">
						<button class="small" onclick={() => remove(s)} disabled={auth.isDemo} aria-label="Delete timer"
							>Delete</button
						>
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
<Pagination bind:page {totalPages} totalItems={sessions.length} itemLabel="timers" />

<style>
	.table-wrap {
		container: kc-timers / inline-size;
	}
	.timer-table {
		width: 100%;
		border-collapse: collapse;
		font-variant-numeric: tabular-nums;
	}
	.timer-table th {
		text-align: left;
		font-size: 0.8rem;
		color: var(--text-muted);
		font-weight: 600;
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid var(--border);
	}
	.timer-table td {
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

	@container kc-timers (max-width: 640px) {
		.timer-table thead {
			display: none;
		}
		.timer-table,
		.timer-table tbody,
		.timer-table tr,
		.timer-table td {
			display: block;
			width: 100%;
			max-width: none;
		}
		.timer-table tr {
			border: 1px solid var(--border);
			border-radius: var(--radius);
			padding: 0.6rem 0.85rem;
			margin-bottom: 0.6rem;
		}
		.timer-table td {
			border-bottom: none;
			padding: 0.25rem 0;
			display: flex;
			justify-content: space-between;
			gap: 0.75rem;
			text-align: left !important;
		}
		.timer-table td[data-label]::before {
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
		.timer-table td.note:empty {
			display: none;
		}
	}
</style>
