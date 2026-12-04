<!--
	A window's titlebar: close box, stripes, centred title, stripes, zoom box.
	The boxes are real buttons only when a handler is passed; otherwise they are
	decoration, so screen readers and Tab skip them.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string | Snippet;
		onclose?: () => void;
		onzoom?: () => void;
		closeLabel?: string;
		zoomLabel?: string;
		/** Heading id, so the window can be aria-labelledby its title. */
		id?: string;
	}

	let { title, onclose, onzoom, closeLabel = 'Close', zoomLabel = 'Zoom', id }: Props = $props();
</script>

<div class="tb">
	{#if onclose}
		<button type="button" class="box" aria-label={closeLabel} title={closeLabel} onclick={onclose}></button>
	{:else}
		<span class="box" aria-hidden="true"></span>
	{/if}
	<span class="str" aria-hidden="true"></span>
	<span class="title" {id}>
		{#if typeof title === 'string'}{title}{:else}{@render title()}{/if}
	</span>
	<span class="str" aria-hidden="true"></span>
	{#if onzoom}
		<button type="button" class="box" aria-label={zoomLabel} title={zoomLabel} onclick={onzoom}></button>
	{:else}
		<span class="box" aria-hidden="true"></span>
	{/if}
</div>

<style>
	.tb {
		display: flex;
		align-items: center;
		gap: 10px;
		height: var(--titlebar-h);
		padding: 0 8px;
		border-bottom: var(--line);
		font-family: var(--font-ui);
		font-size: var(--text-ui);
		font-weight: 600;
		flex: none;
		user-select: none;
	}
	.str {
		flex: 1;
		min-width: 12px;
		height: 14px;
		background: var(--stripes);
	}
	.title {
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 75%;
	}
	.box {
		width: 16px;
		height: 16px;
		flex: none;
		padding: 0;
		border: var(--line);
		border-radius: 0;
		background: var(--paper);
		box-shadow: none;
	}
	button.box:hover {
		background: var(--paper);
	}
	/* Pressed / focused: the box fills, like a classic close box. */
	button.box:active,
	button.box:focus-visible {
		background: var(--ink);
		transform: none;
	}
	/* Phone: the titlebar becomes a section cap (board "Mobile": DOMAINS,
	   OPEN QUESTIONS…). Stripes and decorative boxes go; real close/zoom
	   buttons stay, at the end, thumb-sized. */
	@media (max-width: 640px) {
		.tb {
			height: auto;
			min-height: 32px;
			padding: 4px 6px 4px 14px;
			background: var(--head);
			font-size: 14px;
			font-weight: 400;
			letter-spacing: 0.06em;
			text-transform: uppercase;
		}
		.str,
		span.box {
			display: none;
		}
		.title {
			flex: 1;
			max-width: none;
			text-align: left;
		}
		button.box {
			order: 2;
			width: 30px;
			height: 30px;
			min-height: 0;
		}
	}
</style>
