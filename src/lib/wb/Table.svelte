<!--
	A list of rows with column heads and keyboard selection.

	Focus the list (Tab or click), then ↑/↓ moves the inverted bar one row at a time
	(it jumps, never slides), Home/End go to the ends and Enter opens the selected
	row: its `href`, or `onopen` when given. Pages add "⏎ Open …" to their F-key
	footer as a hint; the list itself handles the key while it has focus.

	Columns are a grid, so `width` is any grid track: '1fr', '120px', 'auto',
	'minmax(0,2fr)'. Render each cell with the `cell` snippet.
-->
<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import Row from './Row.svelte';

	interface Column {
		key: string;
		label: string;
		width?: string;
		align?: 'left' | 'right' | 'center';
	}

	interface Props {
		items: T[];
		columns: Column[];
		cell: Snippet<[T, Column]>;
		/** Stable key per row (an id). Defaults to the index. */
		key?: (item: T) => string | number;
		href?: (item: T) => string;
		onopen?: (item: T) => void;
		/** Index of the selected row; -1 for none. Bindable. */
		selected?: number;
		label?: string;
		empty?: Snippet;
		/** Hide the column-heading row. */
		headless?: boolean;
		/** Let long cells wrap onto more lines instead of ending in "…". */
		wrap?: boolean;
	}

	let {
		items,
		columns,
		cell,
		key,
		href,
		onopen,
		selected = $bindable(-1),
		label,
		empty,
		headless = false,
		wrap = false
	}: Props = $props();

	const listId = $props.id();
	const cols = $derived(columns.map((c) => c.width ?? '1fr').join(' '));
	let list: HTMLDivElement | undefined = $state();

	function open(index: number) {
		const item = items[index];
		if (!item) return;
		if (onopen) onopen(item);
		else if (href) goto(href(item));
	}

	function select(index: number) {
		selected = Math.max(0, Math.min(items.length - 1, index));
		const row = list?.querySelector<HTMLElement>(`#${CSS.escape(`${listId}-${selected}`)}`);
		row?.scrollIntoView({ block: 'nearest' });
	}

	function onkeydown(event: KeyboardEvent) {
		if (!items.length) return;
		const moves: Record<string, () => void> = {
			ArrowDown: () => select(selected + 1),
			ArrowUp: () => select(selected < 0 ? 0 : selected - 1),
			Home: () => select(0),
			End: () => select(items.length - 1),
			Enter: () => open(selected)
		};
		const move = moves[event.key];
		if (!move) return;
		event.preventDefault();
		move();
	}

	// Focusing with the keyboard picks the first row so ↑/↓ have somewhere to start.
	function onfocus() {
		if (selected < 0 && items.length) selected = 0;
	}
</script>

<div class="table" class:wrap>
	{#if !headless}
		<Row head {cols}>
			{#each columns as column (column.key)}
				<span style:text-align={column.align}>{column.label}</span>
			{/each}
		</Row>
	{/if}

	{#if items.length}
		<div
			bind:this={list}
			class="rows"
			role="listbox"
			tabindex="0"
			aria-label={label}
			aria-activedescendant={selected >= 0 ? `${listId}-${selected}` : undefined}
			{onkeydown}
			{onfocus}
		>
			{#each items as item, index (key ? key(item) : index)}
				<Row
					id="{listId}-{index}"
					role="option"
					{cols}
					href={href?.(item)}
					selected={index === selected}
					onclick={() => (selected = index)}
				>
					{#each columns as column (column.key)}
						<span class="cell" style:text-align={column.align}>{@render cell(item, column)}</span>
					{/each}
				</Row>
			{/each}
		</div>
	{:else if empty}
		<div class="empty">{@render empty()}</div>
	{/if}
</div>

<style>
	.table {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.rows:focus {
		outline: none;
	}
	/* A visible cue that the list has keyboard focus: a ring inside the window. */
	.rows:focus-visible {
		outline: var(--line);
		outline-offset: -4px;
	}
	.cell {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.wrap .cell {
		white-space: normal;
		line-height: 1.15;
		padding: 6px 0;
	}
	.empty {
		padding: 18px 14px;
		font-family: var(--font-read);
		font-size: var(--text-read);
	}
</style>
