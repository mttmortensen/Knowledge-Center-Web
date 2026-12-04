// A keyboard cursor for a list page's table: ↑↓ move an inverted row, Enter
// opens it, like picking a file in a Finder window.
//
// Usage on a page:
//
//   const cursor = new RowCursor();
//   useKeys(() => [...cursor.keys('Open domain'), ...otherKeys]);
//   <div {@attach cursor.attach}><DomainTable … /></div>
//
// It works on the DOM rows (`tbody tr`) rather than the data, so the table
// components don't need to know about it, and sorting or filtering just moves the
// marked row along with its element. Enter clicks the row's first link.
//
// Lists that aren't tables pass their own row selector:
//   const cursor = new RowCursor('.session');  // a list of cards

import type { Attachment } from 'svelte/attachments';
import type { KeyBinding } from './keys.svelte';

export class RowCursor {
	/** True while a row is marked; drives the Enter key's disabled state. */
	active = $state(false);
	#root: HTMLElement | null = null;
	#rowSelector: string;

	/** `rows`: what counts as a row inside the attached element. */
	constructor(rows = 'tbody tr') {
		this.#rowSelector = rows;
	}

	attach: Attachment<HTMLElement> = (root) => {
		this.#root = root;
		// Once you're using the keys, the mouse moves the same cursor, so there is
		// only ever one marked row.
		const onover = (event: PointerEvent) => {
			if (!this.active) return;
			const row = (event.target as HTMLElement).closest<HTMLElement>(this.#rowSelector);
			if (row && root.contains(row)) this.#mark(row);
		};
		root.addEventListener('pointerover', onover);
		return () => {
			root.removeEventListener('pointerover', onover);
			if (this.#root === root) this.#root = null;
			this.active = false;
		};
	};

	#rows(): HTMLElement[] {
		return this.#root ? [...this.#root.querySelectorAll<HTMLElement>(this.#rowSelector)] : [];
	}
	#current(): HTMLElement | null {
		return this.#rows().find((row) => row.classList.contains('cursor')) ?? null;
	}
	#mark(row: HTMLElement | null) {
		this.#current()?.classList.remove('cursor');
		if (row) {
			row.classList.add('cursor');
			row.scrollIntoView({ block: 'nearest' });
		}
		this.active = !!row;
	}

	move(step: 1 | -1) {
		const rows = this.#rows();
		if (!rows.length) return;
		const at = rows.indexOf(this.#current()!);
		const next = at < 0 ? (step === 1 ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, at + step));
		this.#mark(rows[next]);
	}
	clear() {
		this.#mark(null);
	}
	open() {
		const row = this.#current();
		const link = row?.matches('a[href]') ? row : row?.querySelector<HTMLElement>('a[href]');
		(link ?? row)?.click();
	}

	/** Ticks the marked row's checkbox, on tables with bulk selection. */
	check() {
		this.#current()?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
	}

	/**
	 * Footer keys: ↑↓ Move, ⏎ <label>, and with `checkable` Space Select row.
	 * (Home/End stay with the page's scrolling.)
	 */
	keys(label = 'Open', { checkable = false } = {}): KeyBinding[] {
		return [
			{ key: 'ArrowDown', display: '↑↓', label: 'Move', run: () => this.move(1) },
			{ key: 'ArrowUp', run: () => this.move(-1) },
			{ key: 'Enter', label, run: () => this.open(), disabled: !this.active },
			...(checkable
				? [{ key: 'Space', label: 'Select row', run: () => this.check(), disabled: !this.active }]
				: [])
		];
	}
}
