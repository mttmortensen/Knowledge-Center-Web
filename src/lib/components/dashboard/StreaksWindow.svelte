<!--
	Dashboard "Streaks · days": one row per kind of work. The pips are the best
	streak, with the current streak filled in, so you can see how close you are.
	Long streaks are capped at MAX_PIPS boxes; the numbers on the right stay exact.
-->
<script lang="ts">
	import { Row, Window } from '$lib/wb';

	interface Streak {
		label: string;
		current: number;
		best: number;
	}

	let { streaks }: { streaks: Streak[] } = $props();

	const MAX_PIPS = 20;

	function pips(s: Streak): { count: number; filled: number } {
		const best = Math.max(s.best, s.current);
		if (best <= MAX_PIPS) return { count: best, filled: s.current };
		return { count: MAX_PIPS, filled: Math.round((s.current / best) * MAX_PIPS) };
	}
</script>

<Window title="Streaks · days">
	{#each streaks as s (s.label)}
		{@const p = pips(s)}
		<Row cols="90px minmax(0,1fr) 120px">
			<span>{s.label}</span>
			<span class="pips" title="{s.current} now, {s.best} best">
				{#each { length: p.count }, i (i)}<span class="pip" class:on={i < p.filled}></span>{/each}
			</span>
			<span class="nums"><b>{s.current}</b> now · <b>{s.best}</b> best</span>
		</Row>
	{/each}
</Window>

<style>
	.pips {
		display: flex;
		flex-wrap: wrap;
		gap: 3px;
		padding: 6px 0;
	}
	.pip {
		width: 12px;
		height: 12px;
		border: var(--line);
	}
	.pip.on {
		background: var(--ink);
	}
	.nums {
		text-align: right;
		font-size: 15px;
	}
</style>
