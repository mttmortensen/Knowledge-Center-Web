// Tracking counts in seconds: a 5 minute timer is a 300 second timer. These
// helpers keep seconds as the headline number and add a readable length beside it.

/** Quick-start presets, in minutes: 5 to 60 in steps of 5. */
export const PRESET_MINUTES = Array.from({ length: 12 }, (_, i) => (i + 1) * 5);

/** The API's ceiling for one timer (a day). */
export const MAX_SECONDS = 86_400;

/** "1,500s" */
export function formatSeconds(seconds: number): string {
	return `${Math.max(0, Math.round(seconds)).toLocaleString('en-US')}s`;
}

/** "25m", "1h 5m", "45s", "2m 30s": the same length in clock units. */
export function humanDuration(seconds: number): string {
	const total = Math.max(0, Math.round(seconds));
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = total % 60;
	if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
	if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`;
	return `${s}s`;
}

/** Seconds for a custom timer, or null when the input isn't a usable length. */
export function customSeconds(amount: number, unit: 'min' | 'sec'): number | null {
	if (!Number.isFinite(amount) || amount <= 0) return null;
	const seconds = Math.round(unit === 'min' ? amount * 60 : amount);
	return seconds >= 1 && seconds <= MAX_SECONDS ? seconds : null;
}

/** Tick counts per node, for the node tables' Tracking column. */
export function tickTotalsByNode(
	ticks: { NodeId: number; ActualSeconds: number }[]
): Map<number, { count: number; seconds: number }> {
	const totals = new Map<number, { count: number; seconds: number }>();
	for (const tick of ticks) {
		const t = totals.get(tick.NodeId) ?? { count: 0, seconds: 0 };
		t.count += 1;
		t.seconds += tick.ActualSeconds;
		totals.set(tick.NodeId, t);
	}
	return totals;
}
