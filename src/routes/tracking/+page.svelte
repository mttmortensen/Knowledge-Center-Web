<script lang="ts">
	import { ticksApi } from '$lib/api/ticks';
	import { timer } from '$lib/stores/timer.svelte';
	import { formatSeconds, humanDuration } from '$lib/tracking/format';
	import type { Tick } from '$lib/types/api';
	import TickTimer from '$lib/components/tracking/TickTimer.svelte';
	import TickTable from '$lib/components/tracking/TickTable.svelte';

	let ticks = $state<Tick[]>([]);
	let loading = $state(true);
	let error = $state('');
	// Open by default when a timer is already running, so it's the first thing you see.
	let showTimer = $state(timer.current !== null);

	const totalSeconds = $derived(ticks.reduce((sum, t) => sum + t.ActualSeconds, 0));
	const completed = $derived(ticks.filter((t) => t.Completed).length);

	async function load() {
		error = '';
		try {
			ticks = await ticksApi.getAll();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load Ticks.';
		} finally {
			loading = false;
		}
	}

	// Reloads whenever a Tick is saved or deleted, from here or any other page.
	$effect(() => {
		timer.version;
		load();
	});

	$effect(() => {
		if (timer.current) showTimer = true;
	});
</script>

<div class="container wide">
	<div class="row-between head">
		<div>
			<h1>Tracking</h1>
			<p class="muted intro">Countdown timers on a Knowledge Node, counted in seconds. Each one is a Tick.</p>
		</div>
		{#if !showTimer}
			<button class="primary" onclick={() => (showTimer = true)}>Start a Tick</button>
		{/if}
	</div>

	{#if showTimer}
		<div class="card">
			<div class="row-between">
				<h2>{timer.current ? 'Running' : 'New Tick'}</h2>
				{#if !timer.current}
					<button class="small" onclick={() => (showTimer = false)}>Close</button>
				{/if}
			</div>
			<TickTimer />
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
				<span class="kpi-value">{ticks.length}</span>
				<span class="muted">Ticks</span>
			</div>
			<div class="kpi">
				<span class="kpi-value">{formatSeconds(totalSeconds)}</span>
				<span class="muted">Tracked · {humanDuration(totalSeconds)}</span>
			</div>
			<div class="kpi">
				<span class="kpi-value">{completed}<span class="of"> / {ticks.length}</span></span>
				<span class="muted">Ran to zero</span>
			</div>
		</div>

		<section>
			<h2>History</h2>
			{#if ticks.length === 0}
				<div class="empty-state">No Ticks yet. Start one above, or from a Knowledge Node's page.</div>
			{:else}
				<TickTable {ticks} showNode pageSize={15} />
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
		grid-template-columns: repeat(3, minmax(0, 1fr));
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
	button.small {
		padding: 0.3rem 0.7rem;
		font-size: 0.85rem;
	}
	@media (max-width: 560px) {
		.kpis {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
