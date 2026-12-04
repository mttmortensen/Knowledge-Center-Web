<!--
	Tracking (board "Tracking"): Totals across the top, the timer and Ticks by
	node side by side, then every saved timer.

	The timer window is always there: it shows the running timer, or the form to
	start one. The page owns the footer, so it reaches into the timer component
	(bind:this) for Space Pause / resume and ⏎ Stop & save.
-->
<script lang="ts">
	import { trackingApi } from '$lib/api/tracking';
	import { timer } from '$lib/stores/timer.svelte';
	import { dayStreaks, formatMinutes, todayKey } from '$lib/tracking/format';
	import type { TrackingCheckIn, TrackingSession } from '$lib/types/api';
	import TrackingTimer from '$lib/components/tracking/TrackingTimer.svelte';
	import TimerHistory from '$lib/components/tracking/TimerHistory.svelte';
	import TickDotChart from '$lib/components/tracking/TickDotChart.svelte';
	import { Desk, Loading, Window, useKeys } from '$lib/wb';

	let sessions = $state<TrackingSession[]>([]);
	let checkIns = $state<TrackingCheckIn[]>([]);
	let loading = $state(true);
	let error = $state('');
	let timerBox = $state<TrackingTimer>();

	const totalSeconds = $derived(sessions.reduce((sum, s) => sum + s.FocusedSeconds, 0));
	const ranToZero = $derived(sessions.filter((s) => s.FocusedSeconds >= s.PlannedMinutes * 60).length);
	const today = $derived(todayKey());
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

	useKeys(() => {
		const running = !!timerBox?.controllable();
		return [
			{
				key: 'Space',
				label: timer.paused ? 'Resume' : 'Pause',
				run: () => timerBox?.togglePause(),
				disabled: !running
			},
			{ key: 'Enter', label: 'Stop & save', run: () => timerBox?.stopAndSave(), disabled: !running },
			{ key: 'F2', label: 'Start timer', run: () => timerBox?.startChosen(), disabled: !timerBox?.ready() },
			{ key: 'Esc', label: 'Back', run: () => history.back() }
		];
	});
</script>

<Desk>
	<header class="page-head">
		<h1>Tracking</h1>
		<p>Focus timers on a Knowledge Node, and Ticks: one each time you tick a node off or save a timer on it.</p>
	</header>

	{#if error}<p class="problem wide">{error}</p>{/if}

	<div class="desk-row">
		<div class="desk-col" style="--basis:100%">
			<Window title="Totals">
				<div class="stats" style="--cols:4">
					<div class="stat">
						<span class="n">{loading ? '…' : formatMinutes(totalSeconds)}</span>
						<span class="cap">Tracked</span>
					</div>
					<div class="stat">
						<span class="n">{loading ? '…' : sessions.length}</span>
						<span class="cap">Timers · {ranToZero} ran to zero</span>
					</div>
					<div class="stat">
						<span class="n">{loading ? '…' : checkIns.length}</span>
						<span class="cap">Ticks · {tickDays.length} {tickDays.length === 1 ? 'day' : 'days'}</span>
					</div>
					<div class="stat">
						<span class="n">{loading ? '…' : `${streak.current} / ${streak.longest}`}</span>
						<span class="cap">Tick streak · current / longest</span>
					</div>
				</div>
			</Window>
		</div>
	</div>

	<div class="desk-row stretch">
		<div class="desk-col" style="--basis:520px">
			<Window title={timer.open ? 'Running' : 'New timer'}>
				{#snippet status()}{timer.open
						? timer.paused
							? 'Paused'
							: 'Counting down'
						: 'One timer at a time'}{/snippet}
				<div class="timer-pad">
					<TrackingTimer bind:this={timerBox} size="lg" />
				</div>
			</Window>
		</div>
		<div class="desk-col" style="--basis:560px; --grow:1.2">
			<Window title="Ticks by node">
				<TickDotChart
					{checkIns}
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
	</div>

	<div class="desk-row">
		<div class="desk-col" style="--basis:100%">
			<Window title="Timer history">
				{#snippet status()}{sessions.length} {sessions.length === 1 ? 'timer' : 'timers'} · {formatMinutes(totalSeconds)}{/snippet}
				{#if loading}
					<Loading label="Loading timers…" />
				{:else if sessions.length === 0}
					<p class="empty">No timers yet. Start one above, or from a Knowledge Node's page.</p>
				{:else}
					<TimerHistory {sessions} showNode pageSize={15} />
				{/if}
			</Window>
		</div>
	</div>
</Desk>

<style>
	.page-head {
		width: 100%;
	}
	.page-head h1 {
		margin: 0;
		font-size: var(--text-display);
		line-height: 1;
	}
	.page-head p {
		margin: 6px 0 0;
		font-family: var(--font-read);
		font-size: 13px;
	}
	.wide {
		width: 100%;
	}
	/* Running and Ticks sit side by side at the same height. */
	.stretch {
		align-items: stretch;
	}
	.stretch > .desk-col > :global(*) {
		flex: 1;
	}
	.timer-pad {
		padding: 18px 22px;
	}
</style>
