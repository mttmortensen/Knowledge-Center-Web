<!--
	A meter made of segments.

	  variant 'cells'   N separate boxes, filled ones in ink: the 10-step confidence
	                    meter, season progress pips.
	  variant 'blocks'  one bar filling in 9px ink blocks: the running timer's
	                    progress. It grows in whole blocks, never a smooth sweep.
	  variant 'solid'   one bar with a plain ink fill: season progress.

	When it first draws, a bar grows in blocks and cells light one after
	another (motion.css .wb-grow / .wb-pip).
-->
<script lang="ts">
	interface Props {
		value: number;
		max?: number;
		/** Number of cells (cells variant). */
		segments?: number;
		variant?: 'cells' | 'blocks' | 'solid';
		label?: string;
		height?: number;
	}

	let { value, max = 10, segments = 10, variant = 'cells', label, height = 20 }: Props = $props();

	const ratio = $derived(max > 0 ? Math.max(0, Math.min(1, value / max)) : 0);
	const filled = $derived(Math.round(ratio * segments));
</script>

<div
	class="bar {variant}"
	role="meter"
	aria-label={label}
	aria-valuemin={0}
	aria-valuemax={max}
	aria-valuenow={value}
	style:--h="{height}px"
	style:--n={segments}
>
	{#if variant === 'cells'}
		{#each { length: segments }, i (i)}
			<span class="seg" class:on={i < filled} class:wb-pip={i < filled} style:--i={i}></span>
		{/each}
	{:else}
		<span class="fill wb-grow" style:width="{ratio * 100}%"></span>
	{/if}
</div>

<style>
	.cells {
		display: grid;
		grid-template-columns: repeat(var(--n), minmax(0, 1fr));
		gap: 3px;
		width: 100%;
	}
	.seg {
		height: var(--h);
		border: var(--line);
		background: var(--paper);
	}
	.seg.on {
		background: var(--ink);
	}
	.blocks {
		width: 100%;
		height: var(--h);
		border: var(--line);
		background: var(--paper);
		padding: 2px;
	}
	.fill {
		display: block;
		height: 100%;
		background: repeating-linear-gradient(90deg, var(--ink) 0 9px, transparent 9px 12px);
	}
	.solid {
		width: 100%;
		height: var(--h);
		border: var(--line);
		background: var(--paper);
	}
	.solid .fill {
		background: var(--ink);
	}
</style>
