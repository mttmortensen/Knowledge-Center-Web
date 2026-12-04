<!--
	Dashboard (board "Home 2 · Dashboard with season + timer").

	This page only loads data and lays windows out on the desk; each window is a
	small presentational component in $lib/components/dashboard. Every load is
	independent, so one failing source leaves the rest of the dashboard working.

	  Row 1  Now (timer + season)        | Needs attention, Streaks
	  Row 2  This season · where the work went
	  Row 3  Activity, Ticks by node     | Recent actions, Library
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { statsApi } from '$lib/api/stats';
	import { actionsApi } from '$lib/api/actions';
	import { learnApi } from '$lib/api/learn';
	import { domainsApi } from '$lib/api/domains';
	import { trackingApi } from '$lib/api/tracking';
	import { currentSeason } from '$lib/stores/season.svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { timer } from '$lib/stores/timer.svelte';
	import { dayStreaks, formatMinutes } from '$lib/tracking/format';
	import type {
		ActionItem,
		Domain,
		LearnOpenQuestion,
		LearnSession,
		RecentAction,
		Stats,
		TrackingCheckIn,
		TrackingSession
	} from '$lib/types/api';
	import { Desk, Row, Table, Window, useKeys } from '$lib/wb';
	import NowWindow from '$lib/components/dashboard/NowWindow.svelte';
	import NeedsAttention from '$lib/components/dashboard/NeedsAttention.svelte';
	import StreaksWindow from '$lib/components/dashboard/StreaksWindow.svelte';
	import SeasonWork from '$lib/components/dashboard/SeasonWork.svelte';
	import ActivityYear from '$lib/components/dashboard/ActivityYear.svelte';
	import TickDotChart from '$lib/components/tracking/TickDotChart.svelte';

	let stats = $state<Stats | null>(null);
	let statsError = $state('');
	let recentActions = $state<RecentAction[]>([]);
	let recentLoading = $state(true);
	let openActions = $state<ActionItem[]>([]);
	let questions = $state<LearnOpenQuestion[]>([]);
	let sessions = $state<LearnSession[]>([]);
	let attentionLoading = $state(true);
	let domains = $state<Domain[]>([]);
	// Tracking isn't in /stats, so the dashboard works it out from the timers and Ticks.
	let timers = $state<TrackingSession[]>([]);
	let ticks = $state<TrackingCheckIn[]>([]);
	let selectedAction = $state(-1);

	/** Runs a load; a failure leaves that window empty instead of breaking the page. */
	async function attempt<T>(load: () => Promise<T>, onError?: (message: string) => void): Promise<T | null> {
		try {
			return await load();
		} catch (err) {
			onError?.(err instanceof Error ? err.message : String(err));
			return null;
		}
	}

	onMount(() => {
		currentSeason.ensure().catch(() => {});

		attempt(statsApi.get, (m) => (statsError = m)).then((s) => (stats = s));
		attempt(() => actionsApi.getRecent()).then((r) => {
			recentActions = r ?? [];
			recentLoading = false;
		});
		Promise.all([
			attempt(actionsApi.getAllOpen),
			attempt(() => learnApi.getOpenQuestions()),
			attempt(learnApi.getSessions)
		]).then(([open, q, s]) => {
			openActions = open ?? [];
			questions = q ?? [];
			sessions = s ?? [];
			attentionLoading = false;
		});
		attempt(() => domainsApi.getAll()).then((d) => (domains = d ?? []));
		attempt(() => trackingApi.getSessions({ status: 'Completed', limit: 500 })).then((t) => (timers = t ?? []));
		// Every Tick, so the chart's "All" range is really all of them.
		attempt(() => trackingApi.getCheckIns()).then((c) => (ticks = c ?? []));
	});

	const tickStreak = $derived(dayStreaks([...new Set(ticks.map((t) => t.Day.slice(0, 10)))]));
	const streaks = $derived([
		{ label: 'Ticks', current: tickStreak.current, best: tickStreak.longest },
		{ label: 'Logs', current: stats?.LogStreak.CurrentStreak ?? 0, best: stats?.LogStreak.LongestStreak ?? 0 },
		{
			label: 'Actions',
			current: stats?.ActionStreak.CurrentStreak ?? 0,
			best: stats?.ActionStreak.LongestStreak ?? 0
		}
	]);

	const trackedSeconds = $derived(timers.reduce((sum, t) => sum + t.FocusedSeconds, 0));
	const topTag = $derived(stats?.TopTags[0] ?? null);
	const day = (iso: string) => new Date(iso).toLocaleDateString('en-US');

	useKeys(() => [
		{ key: 'Enter', display: '⏎', label: 'Open' },
		{ key: 'F2', label: 'New log', run: () => goto('/logs/new') },
		{ key: 'F3', label: 'New action', run: () => goto('/actions/new') },
		{
			key: 'Space',
			label: timer.paused ? 'Resume timer' : 'Pause timer',
			disabled: !timer.open || timer.busy || auth.isDemo,
			run: () => (timer.paused ? timer.resume() : timer.pause())
		}
	]);
</script>

<Desk>
	<div class="desk-row">
		<div class="desk-col" style="--basis:520px; --grow:1.1">
			<NowWindow />
		</div>
		<div class="desk-col" style="--basis:440px">
			<NeedsAttention {questions} {sessions} {openActions} loading={attentionLoading} />
			<StreaksWindow {streaks} />
		</div>
	</div>

	{#if currentSeason.season}
		<div class="desk-row">
			<SeasonWork season={currentSeason.season} {domains} />
		</div>
	{/if}

	<div class="desk-row">
		<div class="desk-col" style="--basis:680px; --grow:1.5">
			{#if stats}
				<ActivityYear logs={stats.CtpByDay} actions={stats.ActionsByDay} />
			{:else}
				<Window title="Log + action activity · past year" pad>
					<p class="quiet">{statsError ? `Couldn't load activity: ${statsError}` : 'Loading…'}</p>
				</Window>
			{/if}
			<Window title="Ticks by node">
				<TickDotChart
					checkIns={ticks}
					ranges={[
						{ label: '7 days', days: 7 },
						{ label: '30 days', days: 30 },
						{ label: '90 days', days: 90 },
						{ label: 'Year', days: 365 },
						{ label: 'All', days: null }
					]}
				/>
			</Window>
		</div>

		<div class="desk-col" style="--basis:380px">
			<Window title="Recent actions">
				{#snippet status()}{recentActions.length} most recent{/snippet}
				{#snippet statusEnd()}<a href="/actions">View all</a>{/snippet}
				<Table
					headless
					wrap
					items={recentActions}
					key={(a) => a.Id}
					href={(a) => `/actions/${a.Id}`}
					bind:selected={selectedAction}
					label="Recent actions"
					columns={[
						{ key: 'text', label: 'Action', width: 'minmax(0,1fr)' },
						{ key: 'date', label: 'Date', width: '86px', align: 'right' }
					]}
				>
					{#snippet cell(a, column)}
						{#if column.key === 'text'}<span title={a.KnowledgeNodeTitle}>{a.ActionText}</span>
						{:else}{day(a.CreatedAt)}{/if}
					{/snippet}
					{#snippet empty()}{recentLoading ? 'Loading…' : 'No actions yet.'}{/snippet}
				</Table>
			</Window>

			<Window title="Library">
				{#if stats}
					<Row cols="minmax(0,1fr) auto" href="/nodes"
						><span>Active knowledge nodes</span><b>{stats.KnowledgeNodes.Active}</b></Row
					>
					<Row cols="minmax(0,1fr) auto" href="/nodes?archived=1"
						><span>Archived knowledge nodes</span><b>{stats.KnowledgeNodes.Archived}</b></Row
					>
					<Row cols="minmax(0,1fr) auto" href="/domains"
						><span>Active domains</span><b>{stats.Domains.Active}</b></Row
					>
					<Row cols="minmax(0,1fr) auto" href="/domains?archived=1"
						><span>Archived domains</span><b>{stats.Domains.Archived}</b></Row
					>
					<Row cols="minmax(0,1fr) auto" href="/tracking"
						><span>Tracked · {timers.length} {timers.length === 1 ? 'timer' : 'timers'}</span><b
							>{formatMinutes(trackedSeconds)}</b
						></Row
					>
					<Row cols="minmax(0,1fr) auto" href={topTag ? `/logs?tag=${encodeURIComponent(topTag.Name)}` : '/tags'}
						><span>Most used tag</span><b
							>{topTag ? `${topTag.Name} · ${topTag.Count} ${topTag.Count === 1 ? 'use' : 'uses'}` : '—'}</b
						></Row
					>
				{:else}
					<p class="quiet pad">{statsError ? `Couldn't load counts: ${statsError}` : 'Loading…'}</p>
				{/if}
			</Window>
		</div>
	</div>
</Desk>

<style>
	.quiet {
		margin: 0;
		font-size: 14px;
	}
	.pad {
		padding: 14px 18px;
	}
	/* The Library list reads a little smaller than a normal list, as on the board. */
	.desk-col :global(a.rw) {
		font-size: 16px;
	}
</style>
