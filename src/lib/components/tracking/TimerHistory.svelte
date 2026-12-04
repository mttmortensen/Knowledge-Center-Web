<script lang="ts">
	import { trackingApi } from '$lib/api/tracking';
	import { auth } from '$lib/stores/auth.svelte';
	import { timer } from '$lib/stores/timer.svelte';
	import { formatMinutes, humanDuration } from '$lib/tracking/format';
	import type { TrackingSession } from '$lib/types/api';
	import Pagination from '$lib/components/Pagination.svelte';
	import { Pill, ask } from '$lib/wb';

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
		const yes = await ask({
			title: 'Delete this timer?',
			body: `Delete this ${formatMinutes(s.FocusedSeconds)} timer? The Tick it made when it was saved goes too.`,
			confirm: 'Delete',
			cancel: 'Keep it',
			danger: true
		});
		if (!yes) return;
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
	<p class="problem">{error}</p>
{/if}

<div class="table-wrap">
	<table class="kc-table static">
		<thead>
			<tr>
				<th class="plain fit">When</th>
				{#if showNode}<th class="plain">Knowledge Node</th>{/if}
				<th class="plain num">Ran</th>
				<th class="plain num">Set</th>
				<th class="plain fit">Result</th>
				<th class="plain">Note</th>
				<th class="plain fit"><span class="sr-only">Delete</span></th>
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
							<small>{s.DomainName}</small>
						</td>
					{/if}
					<td class="num" data-label="Ran" title={humanDuration(s.FocusedSeconds)}>
						<b>{formatMinutes(s.FocusedSeconds)}</b>
					</td>
					<td class="num" data-label="Set" title={humanDuration(s.PlannedMinutes * 60)}>
						{formatMinutes(s.PlannedMinutes * 60)}
					</td>
					<td class="fit" data-label="Result">
						<Pill size="sm" status={ranToZero(s) ? 'ran to zero' : 'stopped early'}
							>{ranToZero(s) ? 'Ran to zero' : 'Stopped early'}</Pill
						>
					</td>
					<td class="note" data-label="Note">{s.Note ?? ''}</td>
					<td class="fit">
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
	.when {
		white-space: nowrap;
	}
	.node a {
		display: block;
	}
	.node small {
		font-size: 13px;
	}
	.note {
		font-family: var(--font-read);
		font-size: 13px;
	}
</style>
