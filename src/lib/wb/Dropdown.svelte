<!--
	A menu: a trigger plus a panel of rows that drops below it.

	Open with a click (or Enter/Space/↓ on the trigger). While open, the menu
	registers its own F-key scope, so the footer shows ↑↓ Select · ⏎ Open · Esc Close
	and Esc closes the menu instead of running the page's Esc. A click outside also
	closes it. The selected row is inverted, like every selection in Workbench.

	Items with `href` navigate; items with `onselect` run it. `danger` shows the row
	in alarm (Log out, Discard).
-->
<script lang="ts" module>
	export interface MenuItem {
		label: string;
		href?: string;
		onselect?: () => void;
		danger?: boolean;
		disabled?: boolean;
		/** Marks the current page's entry. */
		current?: boolean;
		/** A pick-one item (e.g. a theme): true draws a check, false leaves room for one. */
		checked?: boolean;
		/** Draws a solid rule above the item, to set it apart from the list above. */
		divider?: boolean;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import KeyScope from './KeyScope.svelte';

	interface Props {
		items: MenuItem[];
		/** Trigger content; gets `open` so it can draw itself inverted. */
		trigger: Snippet<[boolean]>;
		/** 'bar' = menubar item, 'button' = the ink "+ New" button, 'plain' = icon. */
		look?: 'bar' | 'button' | 'plain';
		align?: 'left' | 'right';
		label?: string;
		/** Inverts the trigger while closed, e.g. Library when you're in a Library page. */
		active?: boolean;
	}

	let { items, trigger, look = 'bar', align = 'left', label, active = false }: Props = $props();

	let open = $state(false);
	let index = $state(-1);
	let root: HTMLDivElement | undefined = $state();
	let triggerEl: HTMLButtonElement | undefined = $state();
	const menuId = $props.id();

	// If any item is a pick-one item, every row keeps a check column so labels line up.
	const marks = $derived(items.some((item) => item.checked !== undefined));
	const enabled = $derived(items.map((item, i) => (item.disabled ? -1 : i)).filter((i) => i >= 0));

	function show(fromKeyboard = false) {
		open = true;
		index = fromKeyboard ? (enabled[0] ?? -1) : -1;
	}
	function hide(refocus = false) {
		open = false;
		index = -1;
		if (refocus) triggerEl?.focus();
	}
	function step(direction: 1 | -1) {
		if (!enabled.length) return;
		const at = enabled.indexOf(index);
		const next = at < 0 ? (direction === 1 ? 0 : enabled.length - 1) : (at + direction + enabled.length) % enabled.length;
		index = enabled[next];
	}
	function choose(i: number) {
		const item = items[i];
		if (!item || item.disabled) return;
		hide();
		if (item.onselect) item.onselect();
		else if (item.href) goto(item.href);
	}

	function onTriggerKeydown(event: KeyboardEvent) {
		if (!open && (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ')) {
			event.preventDefault();
			show(true);
		}
	}

	function onWindowClick(event: MouseEvent) {
		if (open && root && !root.contains(event.target as Node)) hide();
	}
</script>

<svelte:window onclick={onWindowClick} />

<div class="dropdown" bind:this={root}>
	<button
		bind:this={triggerEl}
		type="button"
		class="trigger {look}"
		class:open={open || active}
		aria-haspopup="menu"
		aria-expanded={open}
		aria-controls={open ? menuId : undefined}
		aria-label={label}
		onclick={() => (open ? hide() : show())}
		onkeydown={onTriggerKeydown}
	>
		{@render trigger(open)}
	</button>

	{#if open}
		<!-- Only mounted while open, so its key scope exists only while open. -->
		<KeyScope
			keys={() => [
				{ key: 'ArrowDown', display: '↑↓', label: 'Select', run: () => step(1) },
				{ key: 'ArrowUp', run: () => step(-1) },
				{ key: 'Enter', label: 'Open', run: () => choose(index), overControls: true },
				{ key: 'Esc', label: 'Close menu', run: () => hide(true) }
			]}
		/>
		<div class="dd {align}" id={menuId} role="menu">
			{#each items as item, i (item.label)}
				{#if item.href && !item.disabled}
					<a
						href={item.href}
						role="menuitem"
						class:on={i === index}
						class:danger={item.danger}
						class:divider={item.divider}
						aria-current={item.current ? 'page' : undefined}
						onmouseenter={() => (index = i)}
						onclick={() => hide()}
						>{#if marks}<span class="mark" aria-hidden="true">{item.checked ? '✓' : ''}</span>{/if}{item.label}</a
					>
				{:else}
					<button
						type="button"
						role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
						aria-checked={item.checked}
						class:on={i === index}
						class:danger={item.danger}
						class:divider={item.divider}
						disabled={item.disabled}
						onmouseenter={() => (index = i)}
						onclick={() => choose(i)}
						>{#if marks}<span class="mark" aria-hidden="true">{item.checked ? '✓' : ''}</span>{/if}{item.label}</button
					>
				{/if}
			{/each}
		</div>
	{/if}
</div>

<style>
	.dropdown {
		position: relative;
		display: inline-flex;
	}

	/* ---- Triggers ---- */
	.trigger {
		box-shadow: none;
		border: 0;
		border-radius: 0;
		background: transparent;
		padding: 2px 10px;
		font-size: 18px;
		font-weight: 400;
	}
	.trigger:hover:not(:disabled) {
		background: var(--head);
	}
	.trigger:active:not(:disabled) {
		transform: none;
	}
	.trigger.bar.open,
	.trigger.bar.open:hover {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.trigger.button {
		background: var(--sel-bg);
		color: var(--sel-fg);
		border-radius: var(--radius-btn);
		padding: 1px 12px;
	}
	.trigger.button:hover:not(:disabled),
	.trigger.button.open {
		background: var(--sel-bg);
		color: var(--sel-fg);
		outline: var(--line);
		outline-offset: 2px;
	}
	.trigger.plain {
		padding: 0 6px;
	}
	.trigger.plain.open {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}

	/* ---- Panel ---- */
	.dd {
		position: absolute;
		top: calc(100% + 2px);
		left: 0;
		z-index: 40;
		min-width: 200px;
		display: flex;
		flex-direction: column;
		border: var(--line);
		border-radius: var(--radius-win);
		overflow: hidden;
		background: var(--paper);
		box-shadow: var(--shadow-menu);
	}
	.dd.right {
		left: auto;
		right: 0;
	}
	.dd a,
	.dd button {
		display: block;
		width: 100%;
		padding: 6px 14px;
		border: 0;
		border-bottom: var(--line-dotted);
		border-radius: 0;
		box-shadow: none;
		background: var(--paper);
		color: var(--ink);
		font-family: var(--font-ui);
		font-size: var(--text-ui);
		font-weight: 400;
		text-align: left;
		text-decoration: none;
		white-space: nowrap;
	}
	.dd > :last-child {
		border-bottom: 0;
	}
	.dd .danger {
		color: var(--alarm);
	}
	.dd .divider {
		border-top: var(--line);
	}
	.mark {
		display: inline-block;
		width: 1.4em;
	}
	.dd [aria-current='page'] {
		font-weight: 700;
	}
	.dd .on,
	.dd a.on:hover,
	.dd button.on:hover:not(:disabled) {
		background: var(--sel-bg);
		color: var(--sel-fg);
		border-bottom-color: var(--ink);
	}
	.dd .danger.on {
		background: var(--alarm);
	}
	.dd button:active:not(:disabled) {
		transform: none;
	}
</style>
