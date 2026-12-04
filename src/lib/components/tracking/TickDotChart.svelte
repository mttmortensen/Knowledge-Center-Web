<!--
	Ticks per Knowledge Node as rows of dots: one dot per Tick, growing outward
	from the node's name. When the busiest node has more Ticks than fit across,
	each dot stands for several (said in the legend). Today's Ticks wear the ring.

	Built to sit edge to edge inside a Workbench <Window> (no padding of its own on
	the sides): toolbar strip, dotted rows, legend strip. Used on the dashboard, the
	Tracking page and a node's page.
-->
<script lang="ts">
	import type { TrackingCheckIn } from '$lib/types/api';
	import { ticksByNode, ticksPerDot, todayKey } from '$lib/tracking/format';
	import { formatDay } from '$lib/seasons/stats';
	import { Dot, Segmented } from '$lib/wb';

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
	/** The today ring's extra margin. */
	const EDGE = 8;

	// svelte-ignore state_referenced_locally
	let rangeIndex = $state(initial);
	let showAll = $state(false);
	let trackWidth = $state(0);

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
	const lastDay = $derived(rows.reduce((last, r) => (r.LastDay > last ? r.LastDay : last), ''));
	const perDot = $derived(
		ticksPerDot(rows[0]?.Ticks ?? 0, trackWidth ? (trackWidth - EDGE + GAP) / (DOT + GAP) : 30)
	);

	function dots(ticks: number): number {
		return Math.ceil(ticks / perDot);
	}
</script>

<div class="tick-chart">
	<div class="toolbar">
		<span class="total">
			{total}
			{total === 1 ? 'Tick' : 'Ticks'}{showNames ? ` on ${rows.length} ${rows.length === 1 ? 'node' : 'nodes'}` : ''}{lastDay
				? ` · Last Tick ${formatDay(lastDay, true)}`
				: ''}
		</span>
		<Segmented
			label="Time range"
			options={ranges.map((r, i) => ({ value: i, label: r.label }))}
			bind:value={rangeIndex}
		/>
	</div>

	{#if rows.length === 0}
		<p class="empty">No Ticks in this range. Tick a node off from its page, or when you save a timer.</p>
	{:else}
		<div role="list">
			{#each shown as r (r.NodeId)}
				<div class="row" class:no-names={!showNames} role="listitem">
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
						{#each { length: dots(r.Ticks) }, d (d)}
							<Dot today={d >= dots(r.Ticks) - Math.ceil(r.TodayTicks / perDot)} size={DOT} />
						{/each}
					</div>
					<span class="count">{r.Ticks}</span>
				</div>
			{/each}
		</div>

		<div class="foot">
			<span class="key"><Dot size={DOT} /> {perDot === 1 ? '1 Tick' : `${perDot} Ticks`}</span>
			<span class="key"><Dot size={DOT} today /> today</span>
			{#if rows.length > maxRows}
				<button type="button" class="more" onclick={() => (showAll = !showAll)}>
					{showAll ? 'Show fewer' : `Show all ${rows.length}`}
				</button>
			{/if}
		</div>
	{/if}
</div>

<style>
	.toolbar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		flex-wrap: wrap;
		gap: 10px;
		padding: 12px 14px;
		border-bottom: var(--line);
	}
	.total {
		font-size: 15px;
	}
	.empty {
		margin: 0;
		padding: 14px;
		font-size: 14px;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(140px, 230px) minmax(0, 1fr) 40px;
		gap: 10px;
		align-items: center;
		padding: 8px 14px;
		border-bottom: var(--line-dotted);
	}
	.row:last-child {
		border-bottom: 0;
	}
	.row.no-names {
		grid-template-columns: minmax(0, 1fr) 40px;
	}
	.name {
		display: flex;
		flex-direction: column;
		min-width: 0;
		font-size: 16px;
		line-height: 1.15;
	}
	.name a {
		overflow-wrap: anywhere;
	}
	.name small {
		font-size: 13px;
	}
	.track {
		display: flex;
		align-items: center;
		gap: 4px;
		min-width: 0;
		/* Room for the today ring so it isn't clipped. */
		padding: 4px;
		overflow: hidden;
	}
	.count {
		text-align: right;
		font-weight: 700;
	}
	.foot {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px 16px;
		padding: 8px 14px;
		border-top: var(--line);
		font-size: 14px;
	}
	.key {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.more {
		margin-left: auto;
	}
</style>
