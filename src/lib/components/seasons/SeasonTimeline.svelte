<script lang="ts">
	import type { Season } from '$lib/types/api';
	import { progressPercent } from '$lib/seasons/stats';

	// Seasons never overlap, so they sit on one time axis: from the first season's
	// month to the month after the last one ends, with today marked.
	let { seasons }: { seasons: Season[] } = $props();

	const day = (iso: string) => {
		const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
		return new Date(y, m - 1, d).getTime();
	};

	const range = $derived.by(() => {
		const starts = seasons.map((s) => day(s.PlannedStart));
		const ends = seasons.map((s) => day(s.PlannedEnd));
		const first = new Date(Math.min(...starts, Date.now()));
		const last = new Date(Math.max(...ends, Date.now()));
		return {
			from: new Date(first.getFullYear(), first.getMonth(), 1).getTime(),
			to: new Date(last.getFullYear(), last.getMonth() + 1, 1).getTime()
		};
	});

	const x = (t: number) => ((t - range.from) / (range.to - range.from)) * 100;

	const months = $derived.by(() => {
		const out: { left: number; label: string }[] = [];
		const d = new Date(range.from);
		while (d.getTime() < range.to) {
			const label = d.toLocaleDateString('en-US', { month: 'short' });
			out.push({ left: x(d.getTime()), label: d.getMonth() === 0 ? `${label} ’${String(d.getFullYear()).slice(2)}` : label });
			d.setMonth(d.getMonth() + 1);
		}
		return out;
	});
</script>

<!--
	Ended seasons are filled with the desk colour, the active one fills with a
	light hatch as its days pass, planned ones are dashed. Today is the one alarm
	line. It sits edge to edge in a Workbench window; the legend is below it.
-->
<div class="scroll-x">
	<div class="timeline">
		{#each months as m (m.left)}
			<span class="month" style:left="{m.left}%"><span>{m.label}</span></span>
		{/each}
		{#each seasons as s (s.SeasonId)}
			{@const left = x(day(s.PlannedStart))}
			<a
				href="/seasons/{s.SeasonId}"
				class="block {s.Status.toLowerCase()}"
				style:left="{left}%"
				style:width="{x(day(s.PlannedEnd)) - left}%"
				title="{s.Name} · {s.Status}"
			>
				{#if s.Status === 'Active'}
					<span class="fill" style:width="{progressPercent(s)}%"></span>
				{/if}
				<span class="label">{s.Name}</span>
			</a>
		{/each}
		<span class="today" style:left="{x(Date.now())}%"><span>today</span></span>
	</div>
</div>
<div class="legend">
	<span>Legend:</span>
	<span><i class="sw ended"></i>Ended</span>
	<span><i class="sw active"></i>Active, fill = days elapsed</span>
	<span><i class="sw planned"></i>Planned</span>
</div>

<style>
	.scroll-x {
		overflow-x: auto;
		overflow-y: hidden;
	}
	.timeline {
		position: relative;
		min-width: 640px;
		height: 128px;
		border: var(--line);
		background: var(--field);
		font-family: var(--font-ui);
	}
	/* A dotted rule at each month's start, its name at the top. */
	.month {
		position: absolute;
		top: 0;
		bottom: 0;
		border-left: var(--line-dotted);
	}
	.month:first-child {
		border-left: 0;
	}
	.month span {
		position: absolute;
		top: 2px;
		padding-left: 5px;
		font-size: 14px;
		white-space: nowrap;
	}
	.block {
		position: absolute;
		top: 34px;
		height: 62px;
		box-sizing: border-box;
		border: var(--line);
		background: var(--paper);
		color: var(--ink);
		overflow: hidden;
		text-decoration: none;
	}
	.block:hover {
		outline: var(--line);
		outline-offset: 2px;
	}
	.block.ended {
		background: var(--desk);
	}
	.block.planned {
		border-style: dashed;
	}
	.fill {
		position: absolute;
		inset: 0 auto 0 0;
		background: repeating-linear-gradient(0deg, var(--desk-dot) 0 2px, var(--paper) 2px 4px);
	}
	.label {
		position: relative;
		display: block;
		padding: 4px 8px;
		font-size: 15px;
		line-height: 1.2;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.today {
		position: absolute;
		top: 24px;
		bottom: 0;
		border-left: 3px solid var(--alarm);
	}
	.today span {
		position: absolute;
		bottom: 2px;
		padding-left: 6px;
		color: var(--alarm);
		font-size: 13px;
		font-weight: 700;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 22px;
		margin-top: 12px;
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.legend > span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.sw {
		display: inline-block;
		width: 26px;
		height: 14px;
		border: var(--line);
		background: var(--paper);
	}
	.sw.ended {
		background: var(--desk);
	}
	.sw.active {
		background: repeating-linear-gradient(0deg, var(--desk-dot) 0 2px, var(--paper) 2px 4px);
	}
	.sw.planned {
		border-style: dashed;
		background: none;
	}
</style>
