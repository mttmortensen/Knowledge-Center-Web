<script lang="ts">
	import type { SeasonStats } from '$lib/types/api';
	import { barSegments, nodeSortValue, outsideTopNode, roleShares } from '$lib/seasons/stats';
	import { ariaSort, sortRows, type SortState } from '$lib/utils/tableSort';
	import Pagination from '$lib/components/Pagination.svelte';
	import SortHeader from '$lib/components/SortHeader.svelte';
	import RolePill from './RolePill.svelte';
	import { formatSeconds, humanDuration } from '$lib/tracking/format';

	// A season's activity: totals, where the work went by role, and every node
	// worked on. Shared by the active season page and ended reports.
	let { stats, daysElapsed }: { stats: SeasonStats; daysElapsed: number } = $props();

	const shares = $derived(roleShares(stats));
	const maxScore = $derived(Math.max(0, ...stats.ByDomain.map((d) => d.Score)));
	const drift = $derived(outsideTopNode(stats));

	// Focus timers and tick-offs; missing from seasons that ended before Tracking.
	const tracking = $derived(stats.Tracking);
	const focusSeconds = $derived((tracking?.FocusMinutes ?? 0) * 60);

	const NODES_PAGE_SIZE = 10;
	let nodeSort = $state<SortState>({ key: 'score', dir: 'desc' });
	let nodePage = $state(1);

	const sortedNodes = $derived(sortRows(stats.TopKnowledgeNodes, nodeSort, nodeSortValue));
	const nodeTotalPages = $derived(Math.max(1, Math.ceil(sortedNodes.length / NODES_PAGE_SIZE)));
	const pagedNodes = $derived(
		sortedNodes.slice((nodePage - 1) * NODES_PAGE_SIZE, nodePage * NODES_PAGE_SIZE)
	);

	// A new sort starts back at the top of the list.
	$effect(() => {
		nodeSort;
		nodePage = 1;
	});

	const roleHeading: Record<string, string> = {
		Focus: 'Focus',
		Passive: 'Passive',
		Outside: 'Outside the season'
	};

	function breakdown(d: SeasonStats['ByDomain'][number]): string {
		const parts = [
			d.Logs && `${d.Logs} ${d.Logs === 1 ? 'log' : 'logs'}`,
			d.ActionsCompleted && `${d.ActionsCompleted} done`,
			d.LearnEntries && `${d.LearnEntries} learn`,
			d.Ticks && `${d.Ticks} ${d.Ticks === 1 ? 'Tick' : 'Ticks'}`,
			d.ActionsCreated && `${d.ActionsCreated} created`
		].filter(Boolean);
		return parts.length ? parts.join(' · ') : 'No activity';
	}
</script>

<div class="card kpis">
	<div class="kpi">
		<span class="kpi-value">{stats.FocusShare}%</span>
		<span class="muted">Focus share</span>
	</div>
	<div class="kpi">
		<span class="kpi-value">{stats.ActiveDays}<span class="of"> / {daysElapsed}</span></span>
		<span class="muted">Active days</span>
	</div>
	<div class="kpi">
		<span class="kpi-value">{stats.Totals.Logs}</span>
		<span class="muted">Logs</span>
	</div>
	<div class="kpi">
		<span class="kpi-value"
			>{stats.Totals.ActionsCompleted}<span class="of"> / {stats.Totals.ActionsCreated}</span></span
		>
		<span class="muted">Actions done / created</span>
	</div>
	<div class="kpi">
		<span class="kpi-value">{stats.Totals.LearnEntries}</span>
		<span class="muted"
			>Learn entries · {stats.Totals.LearnSessions}
			{stats.Totals.LearnSessions === 1 ? 'session' : 'sessions'}</span
		>
	</div>
	<a class="kpi tracking" href="#season-tracking">
		<span class="kpi-value">{formatSeconds(focusSeconds)}</span>
		<span class="muted"
			>Tracking · {tracking?.CheckIns ?? 0}
			{(tracking?.CheckIns ?? 0) === 1 ? 'Tick' : 'Ticks'} · {tracking?.FocusSessions ?? 0}
			{(tracking?.FocusSessions ?? 0) === 1 ? 'timer' : 'timers'}</span
		>
	</a>
</div>

{#if drift}
	<div class="callout">
		<strong>Drift</strong>
		<span
			>Your most-worked node, <a href="/nodes/{drift.NodeId}">{drift.Title}</a>, is in {drift.DomainName},
			which isn't in this season.</span
		>
	</div>
{/if}

<div class="stats-grid">
	<div class="card stack">
		<h3>Where the work went</h3>
		<div class="share" aria-label="Share of work by role">
			<span class="focus" style:width="{shares.focus}%"></span>
			<span class="passive" style:width="{shares.passive}%"></span>
			<span class="outside" style:width="{shares.outside}%"></span>
		</div>
		<div class="legend">
			<span><i class="sw focus"></i>Focus <b>{shares.focus}%</b></span>
			<span><i class="sw passive"></i>Passive <b>{shares.passive.toFixed(1)}%</b></span>
			{#if shares.outside > 0}
				<span><i class="sw outside"></i>Outside <b>{shares.outside.toFixed(1)}%</b></span>
			{/if}
		</div>

		<div class="bars">
			{#each stats.ByDomain as d, i (d.DomainId)}
				{#if i === 0 || stats.ByDomain[i - 1].Role !== d.Role}
					<div class="role-divider">{roleHeading[d.Role]}</div>
				{/if}
				{@const seg = barSegments(d, maxScore)}
				<div class="bar-row" class:is-outside={d.Role === 'Outside'}>
					<div class="bar-name">
						<a href="/domains/{d.DomainId}">{d.DomainName}</a>
						<small>{breakdown(d)}</small>
					</div>
					<div class="bar-track">
						{#if d.Score === 0}
							<span class="zero"
								>{d.Role === 'Focus' ? `Nothing yet in ${daysElapsed} days` : 'No activity'}</span
							>
						{:else}
							<span class="seg logs" style:width="{seg.logs}%"></span>
							<span class="seg done" style:width="{seg.done}%"></span>
							<span class="seg learn" style:width="{seg.learn}%"></span>
							<span class="seg ticks" style:width="{seg.ticks}%"></span>
						{/if}
					</div>
					<span class="bar-score">{d.Score}</span>
				</div>
			{/each}
		</div>
		<div class="legend">
			<span><i class="sw logs"></i>Logs</span>
			<span><i class="sw done"></i>Actions done</span>
			<span><i class="sw learn"></i>Learn entries</span>
			<span><i class="sw ticks"></i>Ticks</span>
		</div>
	</div>

	<div class="card stack">
		<h3>Knowledge Nodes</h3>
		{#if stats.TopKnowledgeNodes.length === 0}
			<p class="muted">No scored work yet.</p>
		{:else}
			<div class="scroll-x">
				<table class="nodes">
					<thead>
						<tr>
							<th aria-sort={ariaSort(nodeSort, 'title')}>
								<SortHeader label="Node" sortKey="title" bind:sort={nodeSort} />
							</th>
							<th aria-sort={ariaSort(nodeSort, 'role')}>
								<SortHeader label="Role" sortKey="role" bind:sort={nodeSort} />
							</th>
							<th aria-sort={ariaSort(nodeSort, 'logs')}>
								<SortHeader label="Logs" sortKey="logs" dir="desc" align="right" bind:sort={nodeSort} />
							</th>
							<th aria-sort={ariaSort(nodeSort, 'done')}>
								<SortHeader label="Done" sortKey="done" dir="desc" align="right" bind:sort={nodeSort} />
							</th>
							<th aria-sort={ariaSort(nodeSort, 'learn')}>
								<SortHeader label="Learn" sortKey="learn" dir="desc" align="right" bind:sort={nodeSort} />
							</th>
							<th aria-sort={ariaSort(nodeSort, 'ticks')}>
								<SortHeader label="Ticks" sortKey="ticks" dir="desc" align="right" bind:sort={nodeSort} />
							</th>
							<th aria-sort={ariaSort(nodeSort, 'score')}>
								<SortHeader label="Score" sortKey="score" dir="desc" align="right" bind:sort={nodeSort} />
							</th>
						</tr>
					</thead>
					<tbody>
						{#each pagedNodes as n (n.NodeId)}
							<tr>
								<td><a href="/nodes/{n.NodeId}">{n.Title}</a></td>
								<td><RolePill role={n.Role} /></td>
								<td class="n">{n.Logs}</td>
								<td class="n">{n.ActionsCompleted}</td>
								<td class="n">{n.LearnEntries}</td>
								<td class="n">{n.Ticks ?? 0}</td>
								<td class="n"><b>{n.Score}</b></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<Pagination
				bind:page={nodePage}
				totalPages={nodeTotalPages}
				totalItems={sortedNodes.length}
				itemLabel="nodes"
			/>
		{/if}
		{#if stats.UnfiledLearnEntries > 0}
			<p class="muted">
				{stats.UnfiledLearnEntries} Learn {stats.UnfiledLearnEntries === 1 ? 'entry isn’t' : 'entries aren’t'} filed
				under a node, so they aren't scored.
			</p>
		{/if}
	</div>
</div>


{#if tracking && tracking.Nodes.length > 0}
	<div class="card stack" id="season-tracking">
		<div class="row-between">
			<h3>Tracking</h3>
			<span class="muted small"
				>{formatSeconds(focusSeconds)} focused{focusSeconds ? ` (${humanDuration(focusSeconds)})` : ''} · {tracking.FocusMinutesShare}%
				on Focus domains · {tracking.TrackedDays} tracked {tracking.TrackedDays === 1 ? 'day' : 'days'}</span
			>
		</div>
		<div class="scroll-x">
			<table class="nodes">
				<thead>
					<tr>
						<th><span class="th">Node</span></th>
						<th><span class="th">Role</span></th>
						<th class="n"><span class="th">Ticks</span></th>
						<th class="n"><span class="th">Consistency</span></th>
						<th class="n"><span class="th">Streak</span></th>
						<th class="n"><span class="th">Timers</span></th>
						<th class="n"><span class="th">Focused</span></th>
					</tr>
				</thead>
				<tbody>
					{#each tracking.Nodes as t (t.NodeId)}
						<tr>
							<td><a href="/nodes/{t.NodeId}">{t.NodeTitle}</a></td>
							<td>{#if t.Role}<RolePill role={t.Role} />{/if}</td>
							<td class="n">{t.CheckInDays}</td>
							<td class="n">{Math.round(t.Consistency)}%</td>
							<td class="n">{t.CurrentStreak}<span class="of"> / {t.LongestStreak}</span></td>
							<td class="n">{t.FocusSessions}</td>
							<td class="n" title={humanDuration(t.FocusMinutes * 60)}><b>{formatSeconds(t.FocusMinutes * 60)}</b></td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
{/if}
<style>
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		min-width: 0;
		margin-bottom: 0;
	}
	.kpis {
		display: grid;
		grid-template-columns: repeat(6, minmax(0, 1fr));
		gap: 0.75rem;
	}
	.kpi {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
	}
	a.kpi {
		color: inherit;
	}
	a.kpi:hover {
		text-decoration: none;
	}
	.kpi-value {
		font-size: 1.5rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.of {
		font-size: 0.9rem;
		color: var(--text-muted);
		font-weight: 400;
	}
	.callout {
		margin-bottom: 1rem;
	}
	.stats-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.share {
		display: flex;
		height: 1.1rem;
		border-radius: 4px;
		overflow: hidden;
		background: var(--bg-hover);
	}
	.share span {
		display: block;
		height: 100%;
	}
	.focus {
		background: var(--season-focus);
	}
	.passive {
		background: var(--season-passive);
	}
	.outside {
		background: repeating-linear-gradient(135deg, var(--season-outside) 0 4px, transparent 4px 8px);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		font-size: 0.8rem;
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}
	.legend b {
		color: var(--text);
		font-weight: 600;
	}
	.sw {
		display: inline-block;
		width: 0.7rem;
		height: 0.7rem;
		border-radius: 2px;
		margin-right: 0.3rem;
		vertical-align: -1px;
	}

	.bars {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
	}
	.role-divider {
		font-size: 0.68rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--text-muted);
		border-top: 1px solid var(--border);
		padding-top: 0.45rem;
	}
	.bar-row {
		display: grid;
		grid-template-columns: minmax(0, 12rem) minmax(0, 1fr) 2rem;
		gap: 0.75rem;
		align-items: center;
		font-size: 0.88rem;
	}
	.bar-name {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.bar-name a {
		color: var(--text);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.bar-name small {
		font-size: 0.72rem;
		color: var(--text-muted);
	}
	.bar-track {
		display: flex;
		height: 0.9rem;
		border-radius: 3px;
		overflow: hidden;
	}
	.bar-row.is-outside .seg {
		opacity: 0.45;
	}
	.seg.logs,
	.sw.logs {
		background: var(--accent);
	}
	.seg.done,
	.sw.done {
		background: var(--success);
	}
	.seg.learn,
	.sw.learn {
		background: var(--warning);
	}
	.seg.ticks,
	.sw.ticks {
		background: var(--tick);
	}
	.zero {
		font-size: 0.75rem;
		color: var(--warning);
		white-space: nowrap;
		line-height: 0.9rem;
	}
	.bar-score {
		text-align: right;
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}

	.scroll-x {
		overflow-x: auto;
	}
	.nodes {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.88rem;
		font-variant-numeric: tabular-nums;
	}
	.nodes th {
		padding: 0;
		font-weight: 600;
		color: var(--text-muted);
		font-size: 0.78rem;
		border-bottom: 1px solid var(--border);
	}
	/* Tighter than the listing tables: this one shares its row with another card. */
	.nodes th :global(.sort-header) {
		padding: 0.35rem 0.5rem;
	}
	.nodes td {
		padding: 0.45rem 0.5rem;
		border-bottom: 1px solid var(--border);
	}
	.nodes .n {
		text-align: right;
	}
	.nodes .th {
		display: block;
		padding: 0.35rem 0.5rem;
	}
	.small {
		font-size: 0.8rem;
	}

	@media (max-width: 760px) {
		.kpis {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.stats-grid {
			grid-template-columns: minmax(0, 1fr);
		}
		.bar-row {
			grid-template-columns: minmax(0, 8rem) minmax(0, 1fr) 2rem;
		}
	}
</style>
