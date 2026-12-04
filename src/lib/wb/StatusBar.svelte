<!--
	The strip along a window's bottom edge: counts, the current selection, hints.
	Put the left-hand text in the default slot and anything right-aligned in `end`.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children, end }: { children?: Snippet; end?: Snippet } = $props();
</script>

<div class="status" role="status">
	<span>{@render children?.()}</span>
	{#if end}<span class="end">{@render end()}</span>{/if}
</div>

<style>
	.status {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 16px;
		padding: 4px 10px;
		border-top: var(--line);
		font-family: var(--font-ui);
		font-size: 15px;
		flex: none;
	}
	.end {
		margin-left: auto;
	}
</style>
