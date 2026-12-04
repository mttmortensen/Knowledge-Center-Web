<!--
	One Tick. Ticks are always shown as dots, one per Tick, never as a heat map.
	`today` adds the ring; `live` makes today's ring pulse (only on live views).
	`hollow` is an empty slot (a day with no Tick, where a row needs one).
-->
<script lang="ts">
	interface Props {
		today?: boolean;
		live?: boolean;
		hollow?: boolean;
		size?: number;
		title?: string;
	}

	let { today = false, live = false, hollow = false, size = 10, title }: Props = $props();
</script>

<span
	class="dot"
	class:today
	class:live={today && live}
	class:hollow
	style:width="{size}px"
	style:height="{size}px"
	{title}
	role={title ? 'img' : undefined}
	aria-label={title}
></span>

<style>
	.dot {
		display: inline-block;
		flex: none;
		border-radius: 50%;
		background: var(--ink);
		vertical-align: middle;
	}
	.hollow {
		background: transparent;
		box-shadow: inset 0 0 0 2px var(--ink);
	}
	.today {
		box-shadow:
			0 0 0 2px var(--paper),
			0 0 0 4px var(--ink);
	}
	.live {
		animation: wb-ring-pulse 1.6s var(--e-loop) infinite;
	}
</style>
