<!--
	The basic Workbench surface: 2px ink border, paper, hard 6px shadow, a titlebar
	and an optional status bar.

	Layout rule: a window shrinks to its content. It never stretches to fill a
	column, so there is no dead space under short lists. In a column wrapper give
	it `width:100%` (the default here), not a flex-basis that sets its height.

	`pad` adds the standard 18px content padding; leave it off for lists and tables,
	whose rows run edge to edge.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Titlebar from './Titlebar.svelte';
	import StatusBar from './StatusBar.svelte';

	interface Props {
		title: string | Snippet;
		children?: Snippet;
		/** Status bar text; omit for no status bar. */
		status?: Snippet;
		statusEnd?: Snippet;
		onclose?: () => void;
		onzoom?: () => void;
		pad?: boolean;
		/** Bigger shadow, for dialogs. */
		raised?: boolean;
		/** Zoom in from a dashed rect when it appears: for a window that opens on demand. */
		zoom?: boolean;
		class?: string;
		style?: string;
	}

	let {
		title,
		children,
		status,
		statusEnd,
		onclose,
		onzoom,
		pad = false,
		raised = false,
		zoom = false,
		class: className = '',
		style = ''
	}: Props = $props();

	const titleId = $props.id();
</script>

<section class="win {className}" class:raised class:wb-zoom={zoom} {style} aria-labelledby={titleId}>
	<Titlebar {title} {onclose} {onzoom} id={titleId} />
	<div class="body" class:pad>
		{@render children?.()}
	</div>
	{#if status}
		<StatusBar end={statusEnd}>{@render status()}</StatusBar>
	{/if}
</section>

<style>
	.win {
		display: flex;
		flex-direction: column;
		width: 100%;
		min-width: 0;
		border: var(--line);
		border-radius: var(--radius-win);
		background: var(--paper);
		box-shadow: var(--shadow);
	}
	/* Rounded themes: the first and last strips follow the window's corners. */
	.win > :global(:first-child) {
		border-top-left-radius: inherit;
		border-top-right-radius: inherit;
	}
	.win > :global(:last-child) {
		border-bottom-left-radius: inherit;
		border-bottom-right-radius: inherit;
	}
	.win.raised {
		box-shadow: var(--shadow-dialog);
	}
	/* The zoom rect (motion.css) is drawn from the window's corner. */
	.win.wb-zoom {
		position: relative;
	}
	.body {
		min-width: 0;
	}
	.body.pad {
		padding: 18px 20px;
	}
	/* Phone: no frame or shadow, full width; neighbouring windows share one rule. */
	@media (max-width: 640px) {
		.win,
		.win.raised {
			border-left: 0;
			border-right: 0;
			border-radius: 0;
			box-shadow: none;
			margin-top: calc(-1 * var(--line-w, 2px));
		}
	}
</style>
