<!--
	A list row: Pixelify 17px, 40px tall, dotted divider below. Selection is the
	inverted state (ink background, paper text). `cols` is a CSS grid-template-columns
	value so a list of rows lines up like a table without being one.

	Renders an <a> when given an href (the whole row is the link), otherwise a <div>.
	`head` makes the column-heading row: uppercase label size on the header colour.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		cols?: string;
		href?: string;
		selected?: boolean;
		head?: boolean;
		dim?: boolean;
		onclick?: (event: MouseEvent) => void;
		onmouseenter?: () => void;
		role?: string;
		id?: string;
		children: Snippet;
	}

	let {
		cols = '1fr',
		href,
		selected = false,
		head = false,
		dim = false,
		onclick,
		onmouseenter,
		role,
		id,
		children
	}: Props = $props();
</script>

{#if href}
	<a
		{href}
		{id}
		{role}
		class="rw"
		class:on={selected}
		class:dim
		style:grid-template-columns={cols}
		aria-selected={role === 'option' || role === 'row' ? selected : undefined}
		{onclick}
		{onmouseenter}>{@render children()}</a
	>
{:else}
	<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events
	     (keyboard handling lives on the list/table that owns the rows) -->
	<div
		{id}
		role={role ?? (head ? 'row' : undefined)}
		class="rw"
		class:head
		class:on={selected}
		class:dim
		class:clickable={!!onclick}
		style:grid-template-columns={cols}
		aria-selected={role === 'option' || role === 'row' ? selected : undefined}
		{onclick}
		{onmouseenter}
	>
		{@render children()}
	</div>
{/if}

<style>
	.rw {
		display: grid;
		gap: 10px;
		align-items: center;
		min-height: var(--row-h);
		padding: 0 14px;
		border-bottom: var(--line-dotted);
		font-family: var(--font-ui);
		font-size: var(--text-ui);
		color: inherit;
		text-decoration: none;
	}
	a.rw,
	.rw.clickable {
		cursor: pointer;
	}
	a.rw:hover,
	.rw.clickable:hover {
		background: var(--head);
		color: var(--ink);
	}
	.rw.head {
		min-height: 30px;
		font-size: var(--text-label);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		border-bottom: var(--line);
		background: var(--head);
	}
	.rw.dim {
		background: var(--dim);
	}
	/* Selection = inverted. Instant: the bar jumps, it never slides. */
	.rw.on,
	a.rw.on:hover,
	.rw.clickable.on:hover {
		background: var(--sel-bg);
		color: var(--sel-fg);
		border-bottom-color: var(--ink);
	}
	.rw:last-child {
		border-bottom: 0;
	}
	.rw.head:last-child {
		border-bottom: var(--line);
	}
</style>
