<script lang="ts">
	import type { TrackingCheckIn } from '$lib/types/api';
	import { ticksByNode, ticksPerDot, todayKey } from '$lib/tracking/format';
	import { formatDay } from '$lib/seasons/stats';

	// Ticks per Knowledge Node as rows of dots: one dot per Tick, growing
	// outward from the node's name. When the busiest node has more Ticks than
	// fit across, each dot stands for several (said under the chart).

	interface Range {
		label: string;
		/** Days back from today, counting today; null for everything loaded. */
		days: number | null;
	}

	let {
		checkIns,
		ranges = [
			{ label: '7 days', days: 7 },
			{ label: '30 days', days: 30 },
			{ label: '90 days', days: 90 },
			{ label: 'Year', days: 365 }
		],
		initial = 1,
		maxRows = 10,
		showNames = true
	}: {
		checkIns: TrackingCheckIn[];
		ranges?: Range[];
		initial?: number;
		maxRows?: number;
		/** Off for one node's own page, where the row is that node. */
		showNames?: boolean;
	} = $props();

	const DOT = 10;
	const GAP = 4;
	/** The track's padding plus the today ring's extra margin. */
	const EDGE = 8;

	// svelte-ignore state_referenced_locally
	let rangeIndex = $state(initial);
	let showAll = $state(false);
	let trackWidth = $state(0);

	const today = todayKey();
	const from = $derived.by(() => {
		const days = ranges[rangeIndex]?.days;
		if (days == null) return undefined;
		const d = new Date();
		d.setDate(d.getDate() - (days - 1));
		return todayKey(d);
	});

	const rows = $derived(ticksByNode(checkIns, from));
	const shown = $derived(showAll ? rows : rows.slice(0, maxRows));
	const total = $derived(rows.reduce((sum, r) => sum + r.Ticks, 0));
	const perDot = $derived(ticksPerDot(rows[0]?.Ticks ?? 0, trackWidth ? (trackWidth - EDGE + GAP) / (DOT + GAP) : 30));

	function dots(ticks: number): number {
		return Math.ceil(ticks / perDot);
	}
</script>

<div class="tick-chart">
	<div class="toolbar">
		<span class="muted total">{total} {total === 1 ? 'Tick' : 'Ticks'}{showNames ? ` on ${rows.length} ${rows.length === 1 ? 'node' : 'nodes'}` : ''}</span>
		<div class="ranges" role="group" aria-label="Time range">
			{#each ranges as r, i (r.label)}
				<button type="button" aria-pressed={i === rangeIndex} onclick={() => (rangeIndex = i)}>{r.label}</button>
			{/each}
		</div>
	</div>

	{#if rows.length === 0}
		<p class="muted empty">No Ticks in this range. Tick a node off from its page, or when you save a timer.</p>
	{:else}
		<div class="grid" class:no-names={!showNames} role="list">
			{#each shown as r (r.NodeId)}
				<div class="row" role="listitem">
					{#if showNames}
						<div class="name">
							<a href="/nodes/{r.NodeId}">{r.NodeTitle}</a>
							<small>{r.DomainName}</small>
						</div>
					{/if}
					<!-- Every track is the same grid column, so any of them gives the room for dots. -->
					<div
						class="track"
						bind:clientWidth={trackWidth}
						title="{r.Ticks} {r.Ticks === 1 ? 'Tick' : 'Ticks'}, last {formatDay(r.LastDay)}"
					>
						{#each { length: dots(r.Ticks) } as _, d}
							<span class="dot" class:today={r.LastDay === today && d === dots(r.Ticks) - 1}></span>
						{/each}
					</div>
					<span class="count">{r.Ticks}</span>
				</div>
			{/each}
		</div>

		<div class="foot muted">
			<span><i class="dot"></i> {perDot === 1 ? '1 Tick' : `${perDot} Ticks`}</span>
			<span><i class="dot today"></i> ticked off today</span>
			{#if rows.length > maxRows}
				<button type="button" class="link" onclick={() => (showAll = !showAll)}>
					{showAll ? 'Show fewer' : `Show all ${rows.length}`}
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.tick-chart {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.toolbar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.total {
		font-size: 0.85rem;
	}
	.ranges {
		display: inline-flex;
		border: 1px solid var(--border);
		border-radius: var(--radius);
		overflow: hidden;
	}
	.ranges button {
		border: 0;
		border-radius: 0;
		background: transparent;
		padding: 0.25rem 0.6rem;
		font-size: 0.8rem;
		color: var(--text-muted);
	}
	.ranges button + button {
		border-left: 1px solid var(--border);
	}
	.ranges button[aria-pressed='true'] {
		background: var(--bg-hover);
		color: var(--text);
	}
	.empty {
		margin: 0;
	}
	.grid {
		display: grid;
		grid-template-columns: minmax(5rem, min(11rem, 35%)) minmax(0, 1fr) auto;
		column-gap: 0.75rem;
		row-gap: 0.55rem;
		align-items: center;
	}
	.grid.no-names {
		grid-template-columns: minmax(0, 1fr) auto;
	}
	.row {
		display: contents;
	}
	.name {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.name a,
	.name small {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.name small {
		color: var(--text-muted);
		font-size: 0.72rem;
	}
	.track {
		display: flex;
		gap: 4px;
		padding: 3px;
		overflow: hidden;
	}
	.dot {
		flex: none;
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--tick);
	}
	.track .dot.today {
		margin-left: 2px;
	}
	.dot.today {
		box-shadow: 0 0 0 2px var(--bg-elevated), 0 0 0 3px var(--tick);
	}
	.count {
		font-variant-numeric: tabular-nums;
		font-weight: 600;
		text-align: right;
		min-width: 1.5rem;
	}
	.foot {
		display: flex;
		align-items: center;
		gap: 1rem;
		font-size: 0.78rem;
		flex-wrap: wrap;
	}
	.foot span {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.foot .dot {
		width: 8px;
		height: 8px;
	}
	button.link {
		margin-left: auto;
		background: none;
		border: 0;
		padding: 0;
		color: var(--accent);
		font-size: 0.78rem;
		cursor: pointer;
	}
</style>
