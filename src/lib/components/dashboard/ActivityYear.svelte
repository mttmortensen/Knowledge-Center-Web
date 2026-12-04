<!--
	Dashboard "Log + action activity · past year": one row of 52 week-cells per kind
	of work, shaded paper → ink by how busy the week was (relative to that row's
	busiest week). Logs and actions only: Ticks are never a heat map, they are dots
	(see TickDotChart).

	Activity wave: when there's more activity than the last time this browser
	showed the grid, the cells re-stamp left to right, 90 ms a column.
-->
<script lang="ts">
	import type { CtpDayCount } from '$lib/types/api';
	import { onMount } from 'svelte';
	import { HeatCell, Window, reducedMotion } from '$lib/wb';

	interface Props {
		logs: CtpDayCount[];
		actions: CtpDayCount[];
	}

	let { logs, actions }: Props = $props();

	const WEEKS = 52;
	const DAY_MS = 86_400_000;

	/** Local midnight, so a day's bucket doesn't drift with the time zone. */
	function dayStart(date: Date): number {
		return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
	}
	const today = dayStart(new Date());

	interface Week {
		count: number;
		start: number;
	}

	function weeks(days: CtpDayCount[]): { cells: (Week & { level: 0 | 1 | 2 | 3 })[]; total: number; peakDay: number } {
		const buckets: Week[] = Array.from({ length: WEEKS }, (_, i) => ({
			count: 0,
			start: today - ((WEEKS - 1 - i) * 7 + 6) * DAY_MS
		}));
		let total = 0;
		let peakDay = 0;
		for (const d of days) {
			const [y, m, dd] = d.Date.slice(0, 10).split('-').map(Number);
			const ago = Math.round((today - new Date(y, m - 1, dd).getTime()) / DAY_MS);
			if (ago < 0 || ago >= WEEKS * 7) continue;
			buckets[WEEKS - 1 - Math.floor(ago / 7)].count += d.Count;
			total += d.Count;
			peakDay = Math.max(peakDay, d.Count);
		}
		const max = Math.max(0, ...buckets.map((b) => b.count));
		const cells = buckets.map((b) => ({
			...b,
			level: (b.count === 0 ? 0 : Math.max(1, Math.ceil((3 * b.count) / max))) as 0 | 1 | 2 | 3
		}));
		return { cells, total, peakDay };
	}

	const rows = $derived([
		{ label: 'Logs', one: 'log', many: 'logs', ...weeks(logs) },
		{ label: 'Actions', one: 'action', many: 'actions', ...weeks(actions) }
	]);

	const SEEN = 'kc-activity-seen';
	let wave = $state(false);
	onMount(() => {
		const sum = rows.reduce((n, r) => n + r.total, 0);
		const seen = Number(localStorage.getItem(SEEN) ?? NaN);
		if (!Number.isNaN(seen) && sum > seen && !reducedMotion()) wave = true;
		localStorage.setItem(SEEN, String(sum));
	});

	const weekOf = (start: number) =>
		new Date(start).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
</script>

<Window title="Log + action activity · past year">
	<div class="body">
		{#each rows as row (row.label)}
			<div class="strip">
				<span class="label">{row.label}</span>
				{#each row.cells as cell, i (i)}
					<HeatCell
						fill
						size={18}
						level={cell.level}
						today={i === WEEKS - 1}
						stamp={wave ? i * 90 : undefined}
						title="Week to {weekOf(cell.start + 6 * DAY_MS)}: {plural(cell.count, row.one, row.many)}"
					/>
				{/each}
				<span class="total">{row.total}</span>
			</div>
		{/each}

		<div class="legend">
			<span>one column = one week</span>
			<span class="scale">
				less <HeatCell level={0} /><HeatCell level={1} /><HeatCell level={2} /><HeatCell level={3} /> more
			</span>
			<span class="end">
				most in one day: {plural(rows[0].peakDay, 'log', 'logs')} · {plural(rows[1].peakDay, 'action', 'actions')}
			</span>
		</div>
	</div>
</Window>

<style>
	.body {
		padding: 16px 18px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.strip {
		display: grid;
		grid-template-columns: 90px repeat(52, minmax(0, 1fr)) 50px;
		gap: 2px;
		align-items: center;
	}
	.label {
		font-size: 16px;
	}
	.total {
		text-align: right;
		font-size: 15px;
		font-weight: 700;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 16px;
		margin-top: 6px;
		font-size: 14px;
	}
	.scale {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}
	.end {
		margin-left: auto;
	}
</style>
