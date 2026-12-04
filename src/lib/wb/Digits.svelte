<!--
	A number that rolls (board "Motion · Running timer"): each character sits in
	its own box, and a digit that changes rolls in from below in two frames.
	`blink` makes every ':' blink at 1 Hz, for a running clock.

	Keyed per position, so only the digits that changed re-run their animation:
	12:09 → 12:10 rolls the last two, not all four.
-->
<script lang="ts">
	let { text, blink = false }: { text: string; blink?: boolean } = $props();

	const chars = $derived([...text]);
</script>

<span class="digits" aria-label={text}>
	{#each chars as c, i (i)}
		{#if c === ':'}
			<span class="ch" class:wb-blink={blink} aria-hidden="true">:</span>
		{:else}
			<span class="ch" aria-hidden="true">
				{#key c}<span class="wb-roll">{c}</span>{/key}
			</span>
		{/if}
	{/each}
</span>

<style>
	.digits {
		display: inline-flex;
		font-variant-numeric: tabular-nums;
	}
	.ch {
		display: inline-block;
		overflow: hidden;
	}
</style>
