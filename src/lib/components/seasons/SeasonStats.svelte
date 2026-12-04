<!--
	A season's numbers, one piece at a time. The boards spread them over several
	windows (and in a different order on the active page and the ended report), so
	each page wraps the `part` it wants in its own <Window>:

	  kpis      the six big numbers ("So far")
	  share     one bar: how the work split between Focus, Passive and Outside
	  domains   a bar per domain, made of the four kinds of work, with a legend
	  drift     the callout when the most-worked node is outside the season
	  nodes     every scored node, sortable
	  tracking  timers and Ticks per node

	Roles are patterns, never colours: Focus solid, Passive hatched, Outside a
	light hatch. The four kinds of work are solid, hatch, checker and dots.
-->
<script lang="ts">
	import type { SeasonStats } from '$lib/types/api';
	import { barSegments, nodeSortValue, outsideTopNode, roleShares } from '$lib/seasons/stats';
	import { ariaSort, sortRows, type SortState } from '$lib/utils/tableSort';
	import Pagination from '$lib/components/Pagination.svelte';
	import SortHeader from '$lib/components/SortHeader.svelte';
	import RolePill from './RolePill.svelte';
	import { formatMinutes } from '$lib/tracking/format';

	type Part = 'kpis' | 'share' | 'domains' | 'drift' | 'nodes' | 'tracking';

	let {
		stats,
		daysElapsed,
		part
	}: { stats: SeasonStats; daysElapsed: number; part: Part } = $props();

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
	const pagedNodes = $derived(sortedNodes.slice((nodePage - 1) * NODES_PAGE_SIZE, nodePage * NODES_PAGE_SIZE));

	// A new sort starts back at the top of the list.
	$effect(() => {
		nodeSort;
		nodePage = 1;
	});

	function breakdown(d: SeasonStats['ByDomain'][number]): string {
		const parts = [
			d.Logs && `${d.Logs} ${d.Logs === 1 ? 'log' : 'logs'}`,
			d.ActionsCompleted && `${d.ActionsCompleted}/${d.ActionsCreated} actions`,
			d.LearnEntries && `${d.LearnEntries} learn`,
			d.Ticks && `${d.Ticks} ${d.Ticks === 1 ? 'Tick' : 'Ticks'}`
		].filter(Boolean);
		return parts.length ? parts.join(' · ') : 'No activity';
	}

	const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
</script>

{#if part === 'kpis'}
	<div class="stats">
		<div class="stat"><span class="n">{pct(stats.FocusShare)}</span><span class="cap">Focus share</span></div>
		<div class="stat"><span class="n">{stats.ActiveDays} / {daysElapsed}</span><span class="cap">Active days</span></div>
		<div class="stat"><span class="n">{stats.Totals.Logs}</span><span class="cap">Logs</span></div>
		<div class="stat">
			<span class="n">{stats.Totals.ActionsCompleted} / {stats.Totals.ActionsCreated}</span>
			<span class="cap">Actions done / created</span>
		</div>
		<div class="stat">
			<span class="n">{stats.Totals.LearnEntries}</span>
			<span class="cap">Learn entries · {plural(stats.Totals.LearnSessions, 'session', 'sessions')}</span>
		</div>
		<a class="stat" href="#season-tracking">
			<span class="n">{formatMinutes(focusSeconds)}</span>
			<span class="cap"
				>Tracking · {plural(tracking?.CheckIns ?? 0, 'Tick', 'Ticks')} · {plural(
					tracking?.FocusSessions ?? 0,
					'timer',
					'timers'
				)}</span
			>
		</a>
	</div>
{:else if part === 'share'}
	<div class="share-wrap">
		<div class="share" role="img" aria-label="Focus {pct(shares.focus)}, Passive {pct(shares.passive)}, Outside {pct(shares.outside)}">
			<span class="grow wb-grow">
				{#if shares.focus > 0}<span class="fill-solid" style:width="{shares.focus}%"></span>{/if}
				{#if shares.passive > 0}<span class="fill-hatch" style:width="{shares.passive}%"></span>{/if}
				{#if shares.outside > 0}<span class="fill-lite" style:width="{shares.outside}%"></span>{/if}
			</span>
		</div>
		<div class="legend">
			<span>■ Focus {pct(shares.focus)}</span>
			<span>▨ Passive {pct(shares.passive)}</span>
			{#if shares.outside > 0}<span>░ Outside {pct(shares.outside)}</span>{/if}
		</div>
	</div>
{:else if part === 'domains'}
	{#each stats.ByDomain as d (d.DomainId)}
		{@const seg = barSegments(d, maxScore)}
		<div class="dom-row">
			<RolePill role={d.Role} size="sm" />
			<span class="dom-name">
				<a href="/domains/{d.DomainId}">{d.DomainName}</a>
				<small>{breakdown(d)}</small>
			</span>
			{#if d.Score === 0}
				<span class="zero">{d.Role === 'Focus' ? `Nothing yet in ${daysElapsed} days` : 'No activity'}</span>
			{:else}
				<span class="work" aria-hidden="true">
					<span class="grow wb-grow">
						{#if seg.logs}<span class="fill-solid" style:width="{seg.logs}%"></span>{/if}
						{#if seg.done}<span class="fill-hatch" style:width="{seg.done}%"></span>{/if}
						{#if seg.learn}<span class="fill-checker" style:width="{seg.learn}%"></span>{/if}
						{#if seg.ticks}<span class="fill-dots" style:width="{seg.ticks}%"></span>{/if}
					</span>
				</span>
			{/if}
			<b class="score">{d.Score}</b>
		</div>
	{:else}
		<p class="empty">No work yet.</p>
	{/each}
	<div class="legend strip">
		<span><i class="sw fill-solid"></i>Logs</span>
		<span><i class="sw fill-hatch"></i>Actions done</span>
		<span><i class="sw fill-checker"></i>Learn entries</span>
		<span><i class="sw fill-dots"></i>Ticks</span>
	</div>
{:else if part === 'drift'}
	{#if drift}
		<div class="drift">
			<p class="callout">
				<b>Drift:</b> your most-worked node, <a href="/nodes/{drift.NodeId}">{drift.Title}</a>, is in
				{drift.DomainName}, which isn't in this season.
			</p>
		</div>
	{/if}
{:else if part === 'nodes'}
	{#if stats.TopKnowledgeNodes.length === 0}
		<p class="empty">No scored work yet.</p>
	{:else}
		<div class="table-wrap slim">
			<table class="kc-table">
				<thead>
					<tr>
						<th aria-sort={ariaSort(nodeSort, 'title')}><SortHeader label="Node" sortKey="title" bind:sort={nodeSort} /></th>
						<th class="fit" aria-sort={ariaSort(nodeSort, 'role')}><SortHeader label="Role" sortKey="role" bind:sort={nodeSort} /></th>
						<th class="plain counts-h" title="Logs / actions done / Learn entries / Ticks">Logs / done / learn / ticks</th>
						<th class="num" aria-sort={ariaSort(nodeSort, 'score')}
							><SortHeader label="Score" sortKey="score" dir="desc" align="right" bind:sort={nodeSort} /></th
						>
					</tr>
				</thead>
				<tbody>
					{#each pagedNodes as n (n.NodeId)}
						<tr>
							<td data-label="Node"><a class="main" href="/nodes/{n.NodeId}">{n.Title}</a></td>
							<td data-label="Role" class="fit"><RolePill role={n.Role} size="sm" /></td>
							<td data-label="Logs / done / learn / ticks" class="fit counts"
								>{n.Logs} / {n.ActionsCompleted} / {n.LearnEntries} / {n.Ticks ?? 0}</td
							>
							<td data-label="Score" class="num"><b>{n.Score}</b></td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		<Pagination bind:page={nodePage} totalPages={nodeTotalPages} totalItems={sortedNodes.length} itemLabel="nodes" />
	{/if}
	{#if stats.UnfiledLearnEntries > 0}
		<p class="foot">
			{stats.UnfiledLearnEntries} Learn {stats.UnfiledLearnEntries === 1 ? 'entry isn’t' : 'entries aren’t'} filed under a
			node, so they aren't scored.
		</p>
	{/if}
{:else if part === 'tracking'}
	{#if !tracking || tracking.Nodes.length === 0}
		<p class="empty">No timers or Ticks in this season.</p>
	{:else}
		<p class="summary" id="season-tracking">
			{formatMinutes(focusSeconds)} focused · {pct(tracking.FocusMinutesShare)} on Focus domains · {plural(
				tracking.TrackedDays,
				'tracked day',
				'tracked days'
			)}
		</p>
		<div class="table-wrap slim">
			<table class="kc-table">
				<thead>
					<tr>
						<th class="plain">Node</th>
						<th class="plain fit">Role</th>
						<th class="plain num">Ticks</th>
						<th class="plain num">Consistency</th>
						<th class="plain num">Streak</th>
						<th class="plain num">Timers</th>
						<th class="plain num">Focused</th>
					</tr>
				</thead>
				<tbody>
					{#each tracking.Nodes as t (t.NodeId)}
						<tr>
							<td data-label="Node"><a class="main" href="/nodes/{t.NodeId}">{t.NodeTitle}</a></td>
							<td data-label="Role" class="fit">{#if t.Role}<RolePill role={t.Role} size="sm" />{/if}</td>
							<td data-label="Ticks" class="num" title={plural(t.CheckInDays, 'day', 'days')}>{t.Ticks ?? t.CheckInDays}</td>
							<td data-label="Consistency" class="num">{Math.round(t.Consistency)}%</td>
							<td data-label="Streak" class="num">{t.CurrentStreak} / {t.LongestStreak}</td>
							<td data-label="Timers" class="num">{t.FocusSessions}</td>
							<td data-label="Focused" class="num"><b>{formatMinutes(t.FocusMinutes * 60)}</b></td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
{/if}

<style>
	a.stat:hover .n {
		text-decoration: underline;
	}
	.share-wrap {
		padding: 12px 14px;
		border-bottom: var(--line);
	}
	.share,
	.work {
		display: flex;
		height: 26px;
		border: var(--line);
		background: var(--paper);
		overflow: hidden;
	}
	/* The fills sit in one strip so they grow in together, left to right. */
	.grow {
		display: flex;
		width: 100%;
		height: 100%;
	}
	.grow > span {
		display: block;
		height: 100%;
	}
	.grow > span + span {
		border-left: var(--line);
	}
	.work {
		height: 22px;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 18px;
		margin-top: 6px;
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.legend.strip {
		margin: 0;
		padding: 8px 14px;
		border-top: var(--line);
		font-size: 14px;
	}
	.legend.strip span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.sw {
		display: inline-block;
		width: 18px;
		height: 12px;
		border: var(--line);
	}
	.dom-row {
		display: grid;
		grid-template-columns: 90px minmax(0, 210px) minmax(0, 1fr) 40px;
		gap: 10px;
		align-items: center;
		min-height: var(--row-h);
		padding: 6px 14px;
		border-bottom: var(--line-dotted);
		font-family: var(--font-ui);
	}
	.dom-name {
		display: flex;
		flex-direction: column;
		min-width: 0;
		line-height: 1.15;
	}
	.dom-name a {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.dom-name small {
		font-size: 13px;
	}
	.zero {
		font-size: 14px;
	}
	.score {
		text-align: right;
	}
	.counts {
		font-size: 15px;
		white-space: nowrap;
	}
	/* The header wraps to the width of its numbers. */
	.counts-h {
		width: 1%;
		min-width: 140px;
		white-space: normal;
	}
	.drift {
		padding: 14px;
	}
	.drift .callout {
		margin: 0;
	}
	.summary {
		margin: 0;
		padding: 10px 14px;
		border-bottom: var(--line);
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.foot {
		margin: 0;
		padding: 8px 14px;
		border-top: var(--line-dotted);
		font-family: var(--font-ui);
		font-size: 14px;
	}
	@media (max-width: 640px) {
		.dom-row {
			grid-template-columns: 80px minmax(0, 1fr) 36px;
		}
		.work,
		.zero {
			grid-column: 1 / -1;
			grid-row: 2;
		}
	}
</style>
