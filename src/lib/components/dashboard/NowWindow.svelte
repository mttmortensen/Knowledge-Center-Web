<!--
	Dashboard "Now" window: the running timer on top, the current season below
	(board "Home 2"). Reads the shared timer and season stores directly, since every
	page shares those; it has no data of its own to load.
-->
<script lang="ts">
	import { auth } from '$lib/stores/auth.svelte';
	import { timer } from '$lib/stores/timer.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';
	import { formatMinutes } from '$lib/tracking/format';
	import { idleFocusDomains, progressPercent } from '$lib/seasons/stats';
	import { Button, Dialog, Loading, Pill, SegmentedBar, Window } from '$lib/wb';
	import NoSeasonCard from '$lib/components/seasons/NoSeasonCard.svelte';

	let confirmDiscard = $state(false);

	// Demo mode can't change the timer (the API answers 403), so don't offer it.
	const locked = $derived(timer.busy || auth.isDemo);

	const session = $derived(timer.session);
	const season = $derived(currentSeason.season);
	const idle = $derived(season?.Stats ? idleFocusDomains(season.Stats) : []);

	function discard() {
		confirmDiscard = false;
		timer.cancel();
	}
</script>

<Window title="Now">
	<div class="timer">
		{#if session}
			<div class="cap">{timer.paused ? 'Paused timer' : 'Running timer'}</div>
			<a class="node" href="/nodes/{session.NodeId}">{session.NodeTitle}</a>
			<div class="count">
				<span class="digits">{timer.display}</span>
				<span class="of"
					>{timer.countInSeconds ? 'seconds ' : ''}left of {formatMinutes(timer.plannedSeconds)}</span
				>
			</div>
			<SegmentedBar
				variant="blocks"
				value={timer.elapsed}
				max={timer.plannedSeconds || 1}
				height={16}
				label="Timer progress"
			/>
			{#if timer.error}<p class="error">{timer.error}</p>{/if}
			{#if auth.isDemo}<p class="hint">Timer controls are disabled in demo mode.</p>{/if}
			<div class="controls">
				{#if timer.paused}
					<Button onclick={() => timer.resume()} disabled={locked}>Resume</Button>
				{:else}
					<Button onclick={() => timer.pause()} disabled={locked}>Pause</Button>
				{/if}
				<Button variant="default" onclick={() => timer.stop()} disabled={locked}>
					{timer.busy ? 'Saving…' : 'Stop & save'}
				</Button>
				<button class="discard" onclick={() => (confirmDiscard = true)} disabled={locked}>Discard</button>
			</div>
		{:else}
			<div class="cap">No timer running</div>
			<p class="hint">Run a focus timer on a Knowledge Node. Saving it can add a Tick.</p>
			<div class="controls">
				<Button variant="default" href="/tracking?start">Start a timer</Button>
			</div>
		{/if}
	</div>

	<div class="season">
		{#if season}
			<div class="cap">Current season</div>
			<div class="season-head">
				<a class="season-name" href="/seasons/{season.SeasonId}">{season.Name}</a>
				<span class="days">
					Day {season.DaysElapsed} of {season.DaysPlanned}{#if !season.IsOverdue}
						· {season.DaysRemaining} left{/if}
				</span>
				{#if season.IsOverdue}<Pill variant="dashed" size="sm">past planned end</Pill>{/if}
			</div>
			<SegmentedBar variant="solid" value={progressPercent(season)} max={100} height={14} label="Season progress" />
			{#if idle.length}
				<p class="callout">
					<b>Heads up</b>
					{idle.map((d) => d.DomainName).join(', ')}
					{idle.length === 1 ? "hasn't" : "haven't"} had any work in {season.DaysElapsed} days.
				</p>
			{/if}
		{:else if currentSeason.loaded}
			<NoSeasonCard />
		{:else}
			<div class="cap">Current season</div>
			<Loading rows={0} />
		{/if}
	</div>
</Window>

<Dialog open={confirmDiscard} title="Discard this timer?" escLabel="Keep it" onclose={() => (confirmDiscard = false)} width="440px">
	<p>
		{session?.NodeTitle}: {formatMinutes(timer.elapsed)} so far. Discarding throws it away without counting it or
		adding a Tick.
	</p>
	{#snippet actions()}
		<Button variant="danger" onclick={discard}>Discard</Button>
		<Button variant="default" onclick={() => (confirmDiscard = false)}>Keep it</Button>
	{/snippet}
</Dialog>

<style>
	.timer {
		padding: 18px 22px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.node {
		font-size: 16px;
		align-self: flex-start;
	}
	.count {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 12px;
	}
	.digits {
		font-size: 72px;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.of {
		font-size: 18px;
	}
	.controls {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	/* Discard is alarm text, not a third box: it's the one you shouldn't hit by accident. */
	.discard {
		margin-left: auto;
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
		color: var(--alarm);
		font-size: 16px;
	}
	.discard:hover:not(:disabled) {
		background: none;
		text-decoration: underline;
	}
	.hint,
	.error {
		margin: 0;
		font-size: 14px;
	}
	.error::before {
		content: '! ';
		font-weight: 700;
	}

	.season {
		padding: 14px 22px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		border-top: var(--line);
		background: var(--note);
	}
	.season-head {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 12px;
	}
	.season-name {
		font-size: 22px;
		font-weight: 700;
		text-decoration: none;
	}
	.season-name:hover {
		text-decoration: underline;
	}
	.days {
		font-size: 15px;
	}
	.callout {
		margin: 4px 0 0;
		background: var(--paper);
	}
</style>
