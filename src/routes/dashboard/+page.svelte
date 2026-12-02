<script lang="ts">
	import { onMount } from 'svelte';
	import { statsApi } from '$lib/api/stats';
	import { actionsApi } from '$lib/api/actions';
	import type { Stats, RecentAction } from '$lib/types/api';
	import ContributionCalendar from '$lib/components/ContributionCalendar.svelte';
	import StreakStat from '$lib/components/StreakStat.svelte';
	import TickDotChart from '$lib/components/tracking/TickDotChart.svelte';
	import ActionTable from '$lib/components/ActionTable.svelte';
	import SeasonStrip from '$lib/components/seasons/SeasonStrip.svelte';
	import NoSeasonCard from '$lib/components/seasons/NoSeasonCard.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';
	import { trackingApi } from '$lib/api/tracking';
	import { dayStreaks, formatSeconds, humanDuration, todayKey } from '$lib/tracking/format';
	import type { CtpDayCount, TrackingCheckIn, TrackingSession } from '$lib/types/api';

	let stats = $state<Stats | null>(null);
	let loading = $state(true);
	let error = $state('');

	let recentActions = $state<RecentAction[]>([]);
	let recentActionsLoading = $state(true);
	let recentActionsError = $state('');

	async function load() {
		loading = true;
		error = '';
		try {
			stats = await statsApi.get();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load dashboard stats.';
		} finally {
			loading = false;
		}
	}

	async function loadRecentActions() {
		recentActionsLoading = true;
		recentActionsError = '';
		try {
			recentActions = await actionsApi.getRecent();
		} catch (err) {
			recentActionsError = err instanceof Error ? err.message : 'Failed to load recent actions.';
		} finally {
			recentActionsLoading = false;
		}
	}

	onMount(() => {
		load();
		loadRecentActions();
		loadTracking();
		// A failed season fetch just leaves the season card out.
		currentSeason.ensure().catch(() => {});
	});

	let topTag = $derived(stats?.TopTags[0] ?? null);
	let mostLogsInOneDay = $derived(Math.max(0, ...(stats?.CtpByDay ?? []).map((d) => d.Count)));
	let mostActionsInOneDay = $derived(
		Math.max(0, ...(stats?.ActionsByDay ?? []).map((d) => d.Count))
	);

	// Tracking isn't in /stats, so the dashboard works it out from the timers
	// and tick-offs. A failure just leaves the Tracking card at zero.
	let timers = $state<TrackingSession[]>([]);
	let tickOffs = $state<TrackingCheckIn[]>([]);

	async function loadTracking() {
		const since = new Date();
		since.setDate(since.getDate() - 371);
		try {
			[timers, tickOffs] = await Promise.all([
				trackingApi.getSessions({ status: 'Completed', limit: 500 }),
				trackingApi.getCheckIns({ from: todayKey(since) })
			]);
		} catch {
			timers = [];
			tickOffs = [];
		}
	}

	const trackedSeconds = $derived(timers.reduce((sum, t) => sum + t.FocusedSeconds, 0));
	const ticksByDay = $derived.by((): CtpDayCount[] => {
		const counts = new Map<string, number>();
		for (const c of tickOffs) counts.set(c.Day.slice(0, 10), (counts.get(c.Day.slice(0, 10)) ?? 0) + 1);
		return [...counts].map(([day, count]) => ({ Date: `${day}T00:00:00`, Count: count }));
	});
	const tickStreak = $derived(dayStreaks(ticksByDay.map((d) => d.Date.slice(0, 10))));
	const lastTickDay = $derived(
		ticksByDay.length ? ticksByDay.map((d) => d.Date).sort().at(-1)! : null
	);
	let mostTicksInOneDay = $derived(Math.max(0, ...ticksByDay.map((d) => d.Count)));
</script>

<div class="dashboard">
	<h1>Dashboard</h1>

	{#if error}
		<div class="error-banner">{error}</div>
	{/if}

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if stats}
		<div class="stat-cards">
			<a class="card card-link stat-card" href="/nodes">
				<span class="stat-label muted">Active Knowledge Nodes</span>
				<span class="stat-value stat-number">{stats.KnowledgeNodes.Active}</span>
			</a>
			<a class="card card-link stat-card" href="/nodes?archived=1">
				<span class="stat-label muted">Archived Knowledge Nodes</span>
				<span class="stat-value stat-number">{stats.KnowledgeNodes.Archived}</span>
			</a>
			<a class="card card-link stat-card" href="/domains">
				<span class="stat-label muted">Active Domains</span>
				<span class="stat-value stat-number">{stats.Domains.Active}</span>
			</a>
			<a class="card card-link stat-card" href="/domains?archived=1">
				<span class="stat-label muted">Archived Domains</span>
				<span class="stat-value stat-number">{stats.Domains.Archived}</span>
			</a>
			<a class="card card-link stat-card" href="/tracking">
				<span class="stat-label muted">Tracked</span>
				<span class="stat-value">{formatSeconds(trackedSeconds)}</span>
				<span class="muted"
					>{timers.length}
					{timers.length === 1 ? 'timer' : 'timers'} · {humanDuration(trackedSeconds)}</span
				>
			</a>
			<a
				class="card card-link stat-card"
				href={topTag ? `/logs?tag=${encodeURIComponent(topTag.Name)}` : '/tags'}
			>
				<span class="stat-label muted">Most Used Tag</span>
				<span class="stat-value">{topTag ? topTag.Name : '—'}</span>
				{#if topTag}
					<span class="muted">{topTag.Count} {topTag.Count === 1 ? 'use' : 'uses'}</span>
				{/if}
			</a>
		</div>

		<div class="dashboard-grid">
			<div class="heatmaps-col">
				<div class="card heatmap-card">
					<h2>Log Activity</h2>
					<StreakStat
						currentStreak={stats.LogStreak.CurrentStreak}
						longestStreak={stats.LogStreak.LongestStreak}
						lastEntryDate={stats.LogStreak.LastEntryDate}
						label="log entry"
						mostInOneDay={mostLogsInOneDay}
						mostInOneDayLabel="most logs in one day"
					/>
					<ContributionCalendar data={stats.CtpByDay} />
				</div>

				<div class="card heatmap-card">
					<h2>Completed Actions</h2>
					<StreakStat
						currentStreak={stats.ActionStreak.CurrentStreak}
						longestStreak={stats.ActionStreak.LongestStreak}
						lastEntryDate={stats.ActionStreak.LastEntryDate}
						label="completed action"
						mostInOneDay={mostActionsInOneDay}
						mostInOneDayLabel="most actions in one day"
					/>
					<ContributionCalendar
						data={stats.ActionsByDay}
						singular="completed action"
						plural="completed actions"
						variant="action"
					/>
				</div>

				<div class="card heatmap-card">
					<div class="row-between">
						<h2>Tracking</h2>
						<a href="/tracking">Start a timer</a>
					</div>
					<StreakStat
						currentStreak={tickStreak.current}
						longestStreak={tickStreak.longest}
						lastEntryDate={lastTickDay}
						label="Tick"
						mostInOneDay={mostTicksInOneDay}
						mostInOneDayLabel="most Ticks in one day"
					/>
					<TickDotChart checkIns={tickOffs} />
				</div>
			</div>

			<div class="side-col">
				{#if currentSeason.season}
					<SeasonStrip season={currentSeason.season} />
				{:else if currentSeason.loaded}
					<NoSeasonCard />
				{/if}

				<div class="card side-card">
					<div class="row-between">
						<h2>Recent Actions</h2>
						<a href="/actions">View all</a>
					</div>
					{#if recentActionsError}
						<div class="error-banner">{recentActionsError}</div>
					{:else if recentActionsLoading}
						<p class="muted">Loading…</p>
					{:else if recentActions.length === 0}
						<div class="empty-state">No actions yet.</div>
					{:else}
						<ActionTable actions={recentActions} showNode compact />
					{/if}
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.dashboard {
		max-width: 1600px;
		margin: 0 auto;
		padding: 1.5rem 1rem 4rem;
	}
	@media (max-width: 640px) {
		.dashboard {
			padding: 1.1rem 0.85rem 3rem;
		}
	}

	.stat-cards {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
		gap: 1rem;
		margin: 1.25rem 0 1.5rem;
	}
	.stat-card {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		margin-bottom: 0;
	}
	.stat-value {
		font-size: 1.75rem;
		font-weight: 700;
	}
	/* Bare counts get the room the tag card spends on its "N uses" line. */
	.stat-number {
		font-size: 2.5rem;
		line-height: 1.1;
	}

	.dashboard-grid {
		display: grid;
		grid-template-columns: 2fr 1fr;
		gap: 1rem;
		align-items: start;
	}
	@media (max-width: 800px) {
		.dashboard-grid {
			grid-template-columns: 1fr;
		}
	}
	.heatmaps-col {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}
	.heatmap-card {
		min-width: 0;
	}
	/* Season card above Recent Actions, same width as it. */
	.side-col {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-width: 0;
	}
	.side-card {
		margin-bottom: 0;
	}

	h2 {
		margin-top: 0;
	}
</style>
