<!--
	One square of an activity grid. Four levels, as fills from paper to ink
	(heat-0..3 in patterns.css). Activity only: Ticks are dots, never heat cells.
-->
<script lang="ts">
	interface Props {
		level: 0 | 1 | 2 | 3;
		size?: number;
		title?: string;
		today?: boolean;
		/** Take the width of its grid column; `size` is then the height. */
		fill?: boolean;
		/** Re-stamp after this many ms (the activity wave); leave out for none. */
		stamp?: number;
	}

	let { level, size = 13, title, today = false, fill = false, stamp }: Props = $props();
</script>

<span
	class="hc heat-{level}"
	class:today
	class:stamp={stamp !== undefined}
	style:animation-delay={stamp !== undefined ? `${stamp}ms` : undefined}
	style:width={fill ? undefined : `${size}px`}
	style:height="{size}px"
	{title}
	role={title ? 'img' : undefined}
	aria-label={title}
></span>

<style>
	.hc {
		display: inline-block;
		flex: none;
		border: 1px solid var(--rule);
	}
	.today {
		outline: var(--line);
		outline-offset: 1px;
	}
	/* Shrinks, then stamps back at its level (motion.css). */
	.stamp {
		animation: wb-stamp 180ms step-end both;
	}
</style>
