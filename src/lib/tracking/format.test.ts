import { describe, expect, it } from 'vitest';
import { customSeconds, formatSeconds, humanDuration, PRESET_MINUTES, tickTotalsByNode } from './format';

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

	it('turns custom input into seconds', () => {
		expect(customSeconds(7, 'min')).toBe(420);
		expect(customSeconds(90, 'sec')).toBe(90);
		expect(customSeconds(0, 'sec')).toBeNull();
		expect(customSeconds(2000, 'min')).toBeNull();
		expect(customSeconds(Number.NaN, 'min')).toBeNull();
	});

	it('totals ticks per node', () => {
		const totals = tickTotalsByNode([
			{ NodeId: 1, ActualSeconds: 300 },
			{ NodeId: 1, ActualSeconds: 120 },
			{ NodeId: 2, ActualSeconds: 60 }
		]);
		expect(totals.get(1)).toEqual({ count: 2, seconds: 420 });
		expect(totals.get(2)).toEqual({ count: 1, seconds: 60 });
	});
});
