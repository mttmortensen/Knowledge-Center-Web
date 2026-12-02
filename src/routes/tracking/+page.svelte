<script lang="ts">
	import { trackingApi } from '$lib/api/tracking';
	import { timer } from '$lib/stores/timer.svelte';
	import { dayStreaks, formatSeconds, humanDuration, todayKey } from '$lib/tracking/format';
	import type { TrackingCheckIn, TrackingSession } from '$lib/types/api';
	import TrackingTimer from '$lib/components/tracking/TrackingTimer.svelte';
	import TimerHistory from '$lib/components/tracking/TimerHistory.svelte';

	let sessions = $state<TrackingSession[]>([]);
	let checkIns = $state<TrackingCheckIn[]>([]);
	let loading = $state(true);
	let error = $state('');
	let showTimer = $state(false);

	const totalSeconds = $derived(sessions.reduce((sum, s) => sum + s.FocusedSeconds, 0));
	const ranToZero = $derived(sessions.filter((s) => s.FocusedSeconds >= s.PlannedMinutes * 60).length);
	const today = $derived(todayKey());
	const tickedToday = $derived(checkIns.filter((c) => c.Day.slice(0, 10) === today));
	const tickDays = $derived([...new Set(checkIns.map((c) => c.Day.slice(0, 10)))]);
	const streak = $derived(dayStreaks(tickDays, today));

	async function load() {
		error = '';
		try {
			[sessions, checkIns] = await Promise.all([
				trackingApi.getSessions({ status: 'Completed', limit: 500 }),
				trackingApi.getCheckIns()
			]);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load tracking.';
		} finally {
			loading = false;
		}
	}

	// Reloads whenever a timer is saved, discarded or deleted, from any page.
	$effect(() => {
		timer.version;
		load();
	});

	$effect(() => {
		if (timer.open) showTimer = true;
	});
</script>

<div class="container wide">
	<div class="row-between head">
		<div>
			<h1>Tracking</h1>
			<p class="muted intro">
				Focus timers on a Knowledge Node, counted down in seconds, and Ticks: a node ticked off for the day.
			</p>
		</div>
		{#if !showTimer}
			<button class="primary" onclick={() => (showTimer = true)}>Start a timer</button>
		{/if}
	</div>

	{#if showTimer}
		<div class="card">
			<div class="row-between">
				<h2>{timer.open ? 'Running' : 'New timer'}</h2>
				{#if !timer.open}
					<button class="small" onclick={() => (showTimer = false)}>Close</button>
				{/if}
			</div>
			<TrackingTimer />
		</div>
	{/if}

	{#if error}
		<div class="error-banner">{error}</div>
	{/if}

	{#if loading}
		<p class="muted">Loading…</p>
	{:else}
		<div class="card kpis">
			<div class="kpi">
				<span class="kpi-value">{formatSeconds(totalSeconds)}</span>
				<span class="muted">Tracked · {humanDuration(totalSeconds)}</span>
			</div>
			<div class="kpi">
				<span class="kpi-value">{sessions.length}</span>
				<span class="muted">Timers · {ranToZero} ran to zero</span>
			</div>
			<div class="kpi">
				<span class="kpi-value">{checkIns.length}</span>
				<span class="muted">Ticks · {tickDays.length} {tickDays.length === 1 ? 'day' : 'days'}</span>
			</div>
			<div class="kpi">
				<span class="kpi-value">{streak.current}<span class="of"> / {streak.longest}</span></span>
				<span class="muted">Tick streak · current / longest</span>
			</div>
		</div>

		<section class="card today">
			<h2>Ticked off today</h2>
			{#if tickedToday.length === 0}
				<p class="muted">Nothing yet. Tick a node off from its page, or when you save a timer.</p>
			{:else}
				<div class="chips">
					{#each tickedToday as c (c.NodeId)}
						<a class="tag-pill completed" href="/nodes/{c.NodeId}" title={c.Note ?? c.DomainName}>{c.NodeTitle}</a>
					{/each}
				</div>
			{/if}
		</section>

		<section>
			<h2>Timer history</h2>
			{#if sessions.length === 0}
				<div class="empty-state">No timers yet. Start one above, or from a Knowledge Node's page.</div>
			{:else}
				<TimerHistory {sessions} showNode pageSize={15} />
			{/if}
		</section>
	{/if}
</div>

<style>
	.wide {
		max-width: 1100px;
	}
	.head {
		align-items: flex-start;
		margin-bottom: 1rem;
	}
	h1 {
		margin: 0;
	}
	.intro {
		margin: 0.3rem 0 0;
	}
	h2 {
		margin: 0 0 0.75rem;
		font-size: 1.1rem;
	}
	.card .row-between h2 {
		margin: 0;
	}
	.card .row-between {
		margin-bottom: 0.75rem;
	}
	.kpis {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.75rem;
	}
	.kpi {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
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
	.today p {
		margin: 0;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.chips a:hover {
		text-decoration: none;
	}
	button.small {
		padding: 0.3rem 0.7rem;
		font-size: 0.85rem;
	}
	@media (max-width: 760px) {
		.kpis {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
