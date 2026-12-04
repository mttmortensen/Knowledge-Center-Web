<!--
	The F-key bar at the bottom of every page. It shows the live key scope's
	labelled keys (see keys.svelte.ts) and owns the single window keydown listener
	that runs them. Mounted once, in the root layout.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { keys } from './keys.svelte';

	let { end }: { end?: Snippet } = $props();
</script>

<svelte:window onkeydown={keys.handle} />

<footer class="fkeys">
	{#each keys.chips as chip (chip.display + chip.label)}
		<span class="fk"><b>{chip.display}</b>{chip.label}</span>
	{/each}
	{#if end}<span class="end">{@render end()}</span>{/if}
</footer>

<style>
	.fkeys {
		position: sticky;
		bottom: 0;
		z-index: 30;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 26px;
		min-height: 38px;
		padding: 8px 14px;
		background: var(--bar-bg);
		color: var(--bar-fg);
		border-top: var(--line);
		font-family: var(--font-ui);
		font-size: 16px;
	}
	.fk {
		display: inline-flex;
		align-items: center;
		gap: 8px;
	}
	.fk b {
		background: var(--bar-fg);
		color: var(--bar-bg);
		padding: 1px 8px;
		border-radius: calc(var(--radius-btn) / 2);
		font-weight: 700;
	}
	.end {
		margin-left: auto;
	}
	/* Phones have no F-keys; the tab bar takes this place. On the login page
	   (no tab bar) it stays as the plain bottom strip. */
	@media (max-width: 640px) {
		:global(body:has(.tabbar)) .fkeys {
			display: none;
		}
	}
</style>
