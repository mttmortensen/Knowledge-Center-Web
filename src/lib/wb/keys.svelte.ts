/**
 * The F-key registry: one source of truth for keyboard shortcuts and the footer bar.
 *
 * A page (or a dialog, or an open menu) calls `useKeys(() => [...])` while it is
 * mounted. Each call pushes a *scope*; only the newest scope is live, so a dialog's
 * Esc closes the dialog instead of also running the page's Esc = Back. When the
 * dialog unmounts its scope is removed and the page's keys come back.
 *
 * <FKeyFooter> renders the live scope's labelled bindings and installs the single
 * window keydown listener that runs them. That is why the bar can never drift from
 * what the keys actually do.
 */

import { onDestroy, untrack } from 'svelte';

export interface KeyBinding {
	/** Key name: 'F2', 'Esc', 'Enter', 'Space', 'ArrowUp', 'Tab', or a letter. */
	key: string;
	/** Footer label. Leave out to make the key work without showing it. */
	label?: string;
	/** What the footer chip says instead of the key name, e.g. '↑↓' or 'Click'. */
	display?: string;
	/** Leave out for a hint-only chip (shown, but the key is handled elsewhere). */
	run?: (event: KeyboardEvent) => void;
	/** Also fire while typing in a field. F-keys and Esc always do. */
	inInput?: boolean;
	/** Space/Enter normally belong to a focused button or link; set to take them anyway. */
	overControls?: boolean;
	/** Currently unavailable: the chip is hidden and the key does nothing. */
	disabled?: boolean;
}

interface Scope {
	id: number;
	bindings: KeyBinding[];
}

const GLYPHS: Record<string, string> = {
	Enter: '⏎',
	ArrowUp: '↑',
	ArrowDown: '↓',
	ArrowLeft: '←',
	ArrowRight: '→'
};

/** KeyboardEvent.key → the names bindings use. */
function normalise(key: string): string {
	if (key === 'Escape') return 'Esc';
	if (key === ' ') return 'Space';
	return key.length === 1 ? key.toLowerCase() : key;
}

/** Fields where a plain key types a character instead of being a shortcut. */
function isTyping(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	if (target.isContentEditable) return true;
	const tag = target.tagName;
	if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
	if (tag !== 'INPUT') return false;
	const type = (target as HTMLInputElement).type;
	return !['checkbox', 'radio', 'button', 'submit', 'reset', 'range'].includes(type);
}

/** Buttons, links and list rows answer Space/Enter themselves. */
function isControl(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	return !!target.closest('button, a[href], summary, [role="button"], [role="option"], [role="menuitem"], [role="listbox"], [role="tab"]');
}

class KeyRegistry {
	#next = 0;
	/**
	 * A plain array, not $state. During a page change the new page opens its scope
	 * and the old page closes its own, and Svelte may hold reactive writes back
	 * until the navigation settles; a filtered copy written over a pending push
	 * lost the new page's keys. Plain writes land at once, in any order, and
	 * `#version` tells the footer to read again.
	 */
	#scopes: Scope[] = [];
	#version = $state(0);

	/** The bindings of the newest scope: the only ones that run. */
	get live(): KeyBinding[] {
		void this.#version;
		return this.#scopes.at(-1)?.bindings ?? [];
	}

	/** What the footer shows. */
	get chips(): { display: string; label: string }[] {
		return this.live
			.filter((b) => b.label && !b.disabled)
			.map((b) => ({ display: b.display ?? GLYPHS[b.key] ?? b.key, label: b.label! }));
	}

	open(): number {
		const id = ++this.#next;
		this.#scopes.push({ id, bindings: [] });
		this.#version++;
		return id;
	}

	set(id: number, bindings: KeyBinding[]) {
		const scope = this.#scopes.find((s) => s.id === id);
		if (!scope) return;
		scope.bindings = bindings;
		this.#version++;
	}

	close(id: number) {
		const at = this.#scopes.findIndex((s) => s.id === id);
		if (at < 0) return;
		this.#scopes.splice(at, 1);
		this.#version++;
	}

	handle = (event: KeyboardEvent) => {
		if (event.defaultPrevented || event.isComposing) return;
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		const key = normalise(event.key);
		const binding = this.live.find((b) => b.key === key && b.run && !b.disabled);
		if (!binding) return;
		const passThrough = key === 'Esc' || /^F\d+$/.test(key) || binding.inInput;
		if (isTyping(event.target) && !passThrough) return;
		if ((key === 'Space' || key === 'Enter') && isControl(event.target) && !binding.overControls) return;
		event.preventDefault(); // F3 is the browser's find, F5 reload...
		binding.run!(event);
	};
}

export const keys = new KeyRegistry();

/**
 * Register keyboard shortcuts for as long as the calling component is mounted.
 * Pass a function so labels can change with state (Pause timer / Resume timer).
 *
 *   useKeys(() => [
 *     { key: 'F2', label: 'New log', run: () => goto('/logs/new') },
 *     { key: 'Esc', label: 'Back', run: () => history.back() }
 *   ]);
 */
export function useKeys(bindings: () => KeyBinding[]) {
	const id = keys.open();
	$effect(() => {
		const list = bindings();
		untrack(() => keys.set(id, list));
	});
	onDestroy(() => keys.close(id));
}
