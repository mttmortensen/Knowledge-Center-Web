/**
 * Motion helpers for the pieces CSS can't do alone (page dissolve, boot,
 * the menu's commit blink). CSS animations already respect reduced motion
 * through motion.css; JS-timed ones ask here first and skip themselves.
 */

/** True when the user asked the OS for less motion. */
export function reducedMotion(): boolean {
	return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Resolve after `ms`, or at once under reduced motion. */
export function frames(ms: number): Promise<void> {
	if (reducedMotion()) return Promise.resolve();
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Read a duration token (e.g. '--t-open') in ms from the root styles. */
export function token(name: string, fallback: number): number {
	if (typeof getComputedStyle !== 'function') return fallback;
	const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
	const n = parseFloat(raw);
	if (Number.isNaN(n)) return fallback;
	return raw.endsWith('ms') ? n : raw.endsWith('s') ? n * 1000 : n;
}
