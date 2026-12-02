import { describe, expect, it } from 'vitest';
import {
	formatCountdown,
	formatMinutes,
	ticksByNode,
	ticksPerDot,
	customMinutes,
	dayStreaks,
	focusTotalsByNode,
	formatSeconds,
	humanDuration,
	PRESET_MINUTES
} from './format';

describe('tracking format', () => {
	it('offers 5 to 60 minute presets in steps of 5', () => {
		expect(PRESET_MINUTES[0]).toBe(5);
		expect(PRESET_MINUTES.at(-1)).toBe(60);
		expect(PRESET_MINUTES.every((m) => m % 5 === 0)).toBe(true);
	});

	it('shows seconds as the headline unit', () => {
		expect(formatSeconds(300)).toBe('300s');
		expect(formatSeconds(12600)).toBe('12,600s');
	});

	it('gives a readable clock length', () => {
		expect(humanDuration(45)).toBe('45s');
		expect(humanDuration(150)).toBe('2m 30s');
		expect(humanDuration(1500)).toBe('25m');
		expect(humanDuration(3900)).toBe('1h 5m');
		expect(humanDuration(7200)).toBe('2h');
	});

	it('takes whole minutes from 1 to 240 for a custom timer', () => {
		expect(customMinutes(7)).toBe(7);
		expect(customMinutes(240)).toBe(240);
		expect(customMinutes(0)).toBeNull();
		expect(customMinutes(241)).toBeNull();
		expect(customMinutes(2.5)).toBeNull();
		expect(customMinutes(null)).toBeNull();
	});

	it('totals focus time per node', () => {
		const totals = focusTotalsByNode([
			{ NodeId: 1, FocusedSeconds: 300 },
			{ NodeId: 1, FocusedSeconds: 120 },
			{ NodeId: 2, FocusedSeconds: 60 }
		]);
		expect(totals.get(1)).toEqual({ count: 2, seconds: 420 });
		expect(totals.get(2)).toEqual({ count: 1, seconds: 60 });
	});

	it('counts day streaks, letting today stay open', () => {
		const days = ['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-28', '2026-11-29', '2026-11-30'];
		expect(dayStreaks(days, '2026-12-01')).toEqual({ current: 3, longest: 3 });
		expect(dayStreaks([...days, '2026-12-01'], '2026-12-01')).toEqual({ current: 4, longest: 4 });
		expect(dayStreaks(['2026-11-25'], '2026-12-01')).toEqual({ current: 0, longest: 1 });
		expect(dayStreaks([], '2026-12-01')).toEqual({ current: 0, longest: 0 });
	});

	it('shows tracked time in minutes', () => {
		expect(formatMinutes(45)).toBe('45s');
		expect(formatMinutes(901)).toBe('15m');
		expect(formatMinutes(4504)).toBe('1h 15m');
		expect(formatMinutes(3600)).toBe('1h');
	});

	it('counts down in seconds or as a clock', () => {
		expect(formatCountdown(1500, true)).toBe('1,500');
		expect(formatCountdown(1500, false)).toBe('25:00');
		expect(formatCountdown(65, false)).toBe('1:05');
		expect(formatCountdown(3900, false)).toBe('1:05:00');
	});

	it('counts Ticks per node in a window, most first', () => {
		const c = (NodeId: number, Day: string) => ({ NodeId, NodeTitle: `N${NodeId}`, DomainName: 'D', Day });
		const rows = ticksByNode([c(1, '2026-11-01'), c(2, '2026-11-20'), c(2, '2026-11-21'), c(3, '2026-11-25'), c(1, '2026-11-30')], '2026-11-15');
		expect(rows.map((r) => [r.NodeId, r.Ticks])).toEqual([[2, 2], [1, 1], [3, 1]]);
		expect(rows[1].LastDay).toBe('2026-11-30');
		const sameDay = ticksByNode([c(1, '2026-12-02'), c(1, '2026-12-02'), c(1, '2026-12-01')], undefined, '2026-12-02');
		expect([sameDay[0].Ticks, sameDay[0].TodayTicks]).toEqual([3, 2]);
		expect(ticksByNode([c(1, '2026-11-01')])).toHaveLength(1);
	});

	it('scales dots so the busiest node fits', () => {
		expect(ticksPerDot(12, 30)).toBe(1);
		expect(ticksPerDot(30, 30)).toBe(1);
		expect(ticksPerDot(31, 30)).toBe(2);
		expect(ticksPerDot(200, 20)).toBe(10);
		expect(ticksPerDot(5, 0)).toBe(5);
	});
});
