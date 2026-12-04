// Which look the app wears. A theme is only a set of token overrides in
// tokens.css, switched by `data-theme` on <html>; every component reads the
// tokens, so no component knows which theme is on.
//
// Everything is kept on this device (localStorage), not on the account:
//   kc.theme          the theme picked from the nav button, until you switch again
//   kc.theme.default  the one Settings makes the default; "Reset to default" returns to it
//   kc.theme.names    your names for the themes, { id: name }
//
// src/app.html reads kc.theme / kc.theme.default before the page paints, so a
// reload never flashes the wrong theme. Keep its id list in step with THEMES.

export interface ThemeInfo {
	id: string;
	/** The built-in name; you can rename it in Settings. */
	name: string;
	/** Shown on the nav button. */
	glyph: string;
	blurb: string;
}

export const THEMES: ThemeInfo[] = [
	{ id: 'workbench', name: 'Workbench', glyph: '◆', blurb: 'Paper and ink, pixel type, hard shadows.' },
	{ id: 'classic', name: 'Classic', glyph: '●', blurb: 'The original dark look: soft corners, system type.' }
];

const KEY = 'kc.theme';
const DEFAULT_KEY = 'kc.theme.default';
const NAMES_KEY = 'kc.theme.names';
const FALLBACK = THEMES[0].id;

const isTheme = (id: string | null): id is string => !!id && THEMES.some((t) => t.id === id);

// localStorage can throw (privacy modes, full quota); a theme is never worth an error.
function read(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}
function write(key: string, value: string | null) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		/* not saved; the change still applies until reload */
	}
}
function readNames(): Record<string, string> {
	try {
		const parsed = JSON.parse(read(NAMES_KEY) ?? '{}');
		return parsed && typeof parsed === 'object' ? parsed : {};
	} catch {
		return {};
	}
}

class ThemeState {
	/** The default from Settings. */
	defaultId = $state(FALLBACK);
	/** A pick from the nav button, or null to follow the default. */
	#picked = $state<string | null>(null);
	names = $state<Record<string, string>>({});

	constructor() {
		const stored = read(DEFAULT_KEY);
		this.defaultId = isTheme(stored) ? stored : FALLBACK;
		const picked = read(KEY);
		this.#picked = isTheme(picked) ? picked : null;
		this.names = readNames();
		this.apply();
	}

	/** The theme on screen now. */
	get current(): string {
		return this.#picked ?? this.defaultId;
	}
	/** True when the nav button's pick differs from the default. */
	get overridden(): boolean {
		return this.#picked !== null && this.#picked !== this.defaultId;
	}
	get list(): (ThemeInfo & { label: string })[] {
		return THEMES.map((t) => ({ ...t, label: this.nameOf(t.id) }));
	}
	get info(): ThemeInfo {
		return THEMES.find((t) => t.id === this.current) ?? THEMES[0];
	}

	nameOf(id: string): string {
		return this.names[id]?.trim() || THEMES.find((t) => t.id === id)?.name || id;
	}

	/** Switch now; remembered on this device until you switch again. */
	use(id: string) {
		if (!isTheme(id)) return;
		this.#picked = id === this.defaultId ? null : id;
		write(KEY, this.#picked);
		this.apply();
	}

	setDefault(id: string) {
		if (!isTheme(id)) return;
		this.defaultId = id;
		write(DEFAULT_KEY, id);
		// If you were already on it, you're now just following the default.
		if (this.#picked === id) {
			this.#picked = null;
			write(KEY, null);
		}
		this.apply();
	}

	/** A blank name goes back to the built-in one. */
	rename(id: string, name: string) {
		if (!isTheme(id)) return;
		const next = { ...this.names };
		const clean = name.trim();
		if (!clean || clean === THEMES.find((t) => t.id === id)?.name) delete next[id];
		else next[id] = clean.slice(0, 40);
		this.names = next;
		write(NAMES_KEY, Object.keys(next).length ? JSON.stringify(next) : null);
	}

	resetToDefault() {
		this.#picked = null;
		write(KEY, null);
		this.apply();
	}

	apply() {
		if (typeof document !== 'undefined') document.documentElement.dataset.theme = this.current;
	}
}

export const theme = new ThemeState();
