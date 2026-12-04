<!--
	The area windows sit on: a wrapping row with the standard 36px gap and padding.
	Group windows into columns with <div class="desk-col" style="--basis:560px">
	(defined in base.css). Columns flex side by side and stack when narrow; windows
	inside a column take its full width but only their own height.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children, narrow = false }: { children: Snippet; narrow?: boolean } = $props();
</script>

<div class="desk-layout" class:narrow>
	{@render children()}
</div>

<style>
	.desk-layout {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: var(--gap-desk);
		padding: 32px 36px 36px;
	}
	/* Single-column pages (forms, sheets): keep a readable measure. */
	.narrow {
		max-width: 980px;
		margin: 0 auto;
	}
	/* Phone: windows run edge to edge, one under another, no desk between. */
	@media (max-width: 640px) {
		.desk-layout {
			--gap-desk: 0px;
			gap: 0;
			padding: 0 0 24px;
		}
		.narrow {
			max-width: none;
		}
		/* Anything on the desk that isn't a window (a page heading, an error
		   line, a loading strip) keeps a margin off the screen edge. */
		.desk-layout > :global(:not(.desk-row, .desk-col, .win)) {
			box-sizing: border-box;
			padding-inline: 14px;
			margin-block: 12px;
		}
	}
</style>
