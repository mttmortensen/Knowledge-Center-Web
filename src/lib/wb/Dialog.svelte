<!--
	A modal window over a dithered scrim.

	Built on the native <dialog> element with showModal(): the browser puts it on
	top of everything, makes the page behind it inert and keeps Tab inside it, so
	we don't hand-roll a focus trap. While open it pushes its own key scope: Esc
	runs `onclose` (labelled `escLabel`, e.g. "Keep going"), plus any `keys` you pass.

	Put the buttons in `actions`; give the safe choice variant="default" so Enter's
	target is obvious.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Titlebar from './Titlebar.svelte';
	import KeyScope from './KeyScope.svelte';
	import type { KeyBinding } from './keys.svelte';

	interface Props {
		open: boolean;
		title: string;
		onclose: () => void;
		children: Snippet;
		actions?: Snippet;
		escLabel?: string;
		/** Extra footer keys while the dialog is open, e.g. Tab Next field. */
		keys?: KeyBinding[];
		width?: string;
	}

	let {
		open,
		title,
		onclose,
		children,
		actions,
		escLabel = 'Cancel',
		keys = [],
		width = '520px'
	}: Props = $props();

	let dialog: HTMLDialogElement | undefined = $state();
	const titleId = $props.id();

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) dialog.showModal();
		if (!open && dialog.open) dialog.close();
	});

	// The browser's own Esc handling (the "cancel" event) would close the element
	// behind Svelte's back; route it through onclose so `open` stays the truth.
	function oncancel(event: Event) {
		event.preventDefault();
		onclose();
	}
</script>

<dialog bind:this={dialog} {oncancel} aria-labelledby={titleId} style:width>
	{#if open}
		<KeyScope keys={() => [...keys, { key: 'Esc', label: escLabel, run: onclose }]} />
		<div class="frame">
			<Titlebar {title} {onclose} closeLabel={escLabel} id={titleId} />
			<div class="body">{@render children()}</div>
			{#if actions}<div class="actions">{@render actions()}</div>{/if}
		</div>
	{/if}
</dialog>

<style>
	dialog {
		max-width: calc(100vw - 32px);
		max-height: calc(100vh - 48px);
		padding: 0;
		border: var(--line);
		border-radius: var(--radius-win);
		background: var(--paper);
		color: var(--ink);
		box-shadow: var(--shadow-dialog);
		overflow: auto;
	}
	/* Drops in from up-left as its shadow shrinks (motion.css). */
	dialog[open] {
		animation: wb-drop var(--t-snap) steps(3) both;
	}
	/* ::backdrop doesn't inherit custom properties everywhere, so the scrim's
	   translucent ink is spelled out (same values as .scrim in patterns.css). */
	dialog::backdrop {
		background-color: rgb(23 21 15 / 0.18);
		background-image:
			linear-gradient(45deg, rgb(23 21 15 / 0.35) 25%, transparent 25%, transparent 75%, rgb(23 21 15 / 0.35) 75%),
			linear-gradient(45deg, rgb(23 21 15 / 0.35) 25%, transparent 25%, transparent 75%, rgb(23 21 15 / 0.35) 75%);
		background-size: 4px 4px;
		background-position:
			0 0,
			2px 2px;
	}
	.frame {
		display: flex;
		flex-direction: column;
	}
	.body {
		padding: 18px 20px;
	}
	/* The safe choice breathes its ring a few times so Enter's target is obvious. */
	.actions :global(.primary) {
		animation: wb-ring-out var(--t-loop) steps(1) 3;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 16px;
		padding: 12px 20px 18px;
		border-top: var(--line-dotted);
	}
</style>
