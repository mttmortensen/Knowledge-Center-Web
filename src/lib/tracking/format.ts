// Tracked time shows in minutes across the app. Counting the running timer down
// in plain seconds (a 5 minute timer is 300) is an option picked when it starts.

/** Quick-start presets, in minutes: 5 to 60 in steps of 5. */
export const PRESET_MINUTES = Array.from({ length: 12 }, (_, i) => (i + 1) * 5);

/** The API takes whole minutes, 1 to 240. */
export const MAX_MINUTES = 240;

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

/** Tracked time as the app shows it: "45s" under a minute, else "15m" or "1h 15m" (to the nearest minute). */
export function formatMinutes(seconds: number): string {
	const total = Math.max(0, Math.round(seconds));
	if (total < 60) return `${total}s`;
	const minutes = Math.round(total / 60);
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	if (h === 0) return `${m}m`;
	return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

/** The running timer: plain seconds ("1,500") when counting in seconds, else a clock ("25:00", "1:05:00"). */
export function formatCountdown(seconds: number, inSeconds: boolean): string {
	const total = Math.max(0, Math.round(seconds));
	if (inSeconds) return total.toLocaleString('en-US');
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = String(total % 60).padStart(2, '0');
	return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Minutes for a custom timer, or null unless it's a whole number from 1 to 240. */
export function customMinutes(amount: number | null | undefined): number | null {
	if (amount == null || !Number.isInteger(amount)) return null;
	return amount >= 1 && amount <= MAX_MINUTES ? amount : null;
}

/** Completed timers and their focused seconds per node, for the node tables. */
export function focusTotalsByNode(
	sessions: { NodeId: number; FocusedSeconds: number }[]
): Map<number, { count: number; seconds: number }> {
	const totals = new Map<number, { count: number; seconds: number }>();
	for (const s of sessions) {
		const t = totals.get(s.NodeId) ?? { count: 0, seconds: 0 };
		t.count += 1;
		t.seconds += s.FocusedSeconds;
		totals.set(s.NodeId, t);
	}
	return totals;
}

/** Today in the browser's calendar, as yyyy-MM-dd. */
export function todayKey(date = new Date()): string {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Current and longest run of consecutive days in a set of yyyy-MM-dd days. A
 * streak still counts through yesterday when today isn't ticked yet.
 */
export function dayStreaks(days: string[], today = todayKey()): { current: number; longest: number } {
	const set = new Set(days);
	const toMs = (key: string) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10));
	const DAY = 86_400_000;
	const sorted = [...set].map(toMs).sort((a, b) => a - b);

	let longest = 0;
	let run = 0;
	for (let i = 0; i < sorted.length; i++) {
		run = i > 0 && sorted[i] - sorted[i - 1] === DAY ? run + 1 : 1;
		longest = Math.max(longest, run);
	}

	let cursor = set.has(today) ? toMs(today) : toMs(today) - DAY;
	let current = 0;
	const keys = new Set(sorted);
	while (keys.has(cursor)) {
		current++;
		cursor -= DAY;
	}
	return { current, longest };
}

export interface NodeTicks {
	NodeId: number;
	NodeTitle: string;
	DomainName: string;
	Ticks: number;
	/** The node's latest tick-off day, yyyy-MM-dd. */
	LastDay: string;
	/** Ticks on `today`. */
	TodayTicks: number;
}

/** Tick-offs per node on or after `from` (yyyy-MM-dd), most Ticks first. */
export function ticksByNode(
	checkIns: { NodeId: number; NodeTitle: string; DomainName: string; Day: string }[],
	from?: string,
	today = todayKey()
): NodeTicks[] {
	const byNode = new Map<number, NodeTicks>();
	for (const c of checkIns) {
		const day = c.Day.slice(0, 10);
		if (from && day < from) continue;
		const row = byNode.get(c.NodeId) ?? { NodeId: c.NodeId, NodeTitle: c.NodeTitle, DomainName: c.DomainName, Ticks: 0, LastDay: day, TodayTicks: 0 };
		row.Ticks += 1;
		if (day === today) row.TodayTicks += 1;
		if (day > row.LastDay) row.LastDay = day;
		byNode.set(c.NodeId, row);
	}
	return [...byNode.values()].sort(
		(a, b) => b.Ticks - a.Ticks || b.LastDay.localeCompare(a.LastDay) || a.NodeTitle.localeCompare(b.NodeTitle)
	);
}

/** How many Ticks one dot stands for, so the busiest node's dots fit in `room` dots. */
export function ticksPerDot(maxTicks: number, room: number): number {
	const fit = Math.max(1, Math.floor(room));
	return maxTicks <= fit ? 1 : Math.ceil(maxTicks / fit);
}
