import { browser } from '$app/environment';
import { ticksApi } from '$lib/api/ticks';
import type { Tick } from '$lib/types/api';

// The one Tracking timer. It lives here rather than in a page so it keeps
// counting while you move around the app, and it's saved to localStorage so a
// reload (or a closed tab) doesn't lose it. Time is worked out from timestamps,
// not by counting interval callbacks, so a throttled background tab stays exact.
//
// A timer that reaches zero is recorded as a completed Tick from whatever page
// is open; one stopped early is recorded with the seconds it actually ran.

const STORAGE_KEY = 'kc_timer';

interface Running {
	nodeId: number;
	nodeTitle: string;
	plannedSeconds: number;
	note: string;
	/** Epoch ms the timer hits zero; null while paused. */
	endsAt: number | null;
	/** Seconds left when paused; null while running. */
	pausedRemaining: number | null;
}

class TimerState {
	current = $state<Running | null>(null);
	/** Epoch ms, refreshed several times a second while a timer is running. */
	now = $state(Date.now());
	saving = $state(false);
	error = $state('');
	/** The Tick just recorded, until the next timer starts. */
	lastSaved = $state<Tick | null>(null);
	/** Bumps on every save or delete, so Tick lists know to reload. */
	version = $state(0);

	#interval: ReturnType<typeof setInterval> | null = null;

	constructor() {
		if (!browser) return;
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (raw) this.current = JSON.parse(raw) as Running;
		} catch {
			localStorage.removeItem(STORAGE_KEY);
		}
		if (this.current) this.#startTicking();
	}

	get remaining(): number {
		const c = this.current;
		if (!c) return 0;
		if (c.endsAt === null) return c.pausedRemaining ?? c.plannedSeconds;
		return Math.max(0, Math.ceil((c.endsAt - this.now) / 1000));
	}

	get elapsed(): number {
		return this.current ? this.current.plannedSeconds - this.remaining : 0;
	}

	get paused(): boolean {
		return this.current?.endsAt === null;
	}

	start(nodeId: number, nodeTitle: string, plannedSeconds: number, note = '') {
		if (this.current) return;
		this.lastSaved = null;
		this.error = '';
		this.now = Date.now();
		this.#set({
			nodeId,
			nodeTitle,
			plannedSeconds,
			note,
			endsAt: this.now + plannedSeconds * 1000,
			pausedRemaining: null
		});
		this.#startTicking();
		// Asked on a click, so the browser will show the prompt. Used to say the
		// timer finished when the tab isn't in front.
		if ('Notification' in window && Notification.permission === 'default') {
			Notification.requestPermission().catch(() => {});
		}
	}

	pause() {
		const c = this.current;
		if (!c || c.endsAt === null) return;
		this.#set({ ...c, endsAt: null, pausedRemaining: this.remaining });
	}

	resume() {
		const c = this.current;
		if (!c || c.endsAt !== null) return;
		this.now = Date.now();
		this.#set({ ...c, endsAt: this.now + (c.pausedRemaining ?? c.plannedSeconds) * 1000, pausedRemaining: null });
	}

	setNote(note: string) {
		if (this.current) this.#set({ ...this.current, note });
	}

	/** Ends the timer early and records the seconds it ran. Under a second isn't kept. */
	stop() {
		const c = this.current;
		if (!c) return;
		this.now = Date.now();
		const ran = this.elapsed;
		if (ran < 1) {
			this.discard();
			return;
		}
		this.#record(c, ran);
	}

	/** Throws the timer away without recording anything. */
	discard() {
		this.#set(null);
		this.error = '';
		this.#stopTicking();
	}

	/** Tells Tick lists to reload, e.g. after one is deleted. */
	changed() {
		this.version += 1;
	}

	#tick = () => {
		this.now = Date.now();
		const c = this.current;
		if (c && c.endsAt !== null && this.remaining <= 0 && !this.saving) {
			this.#chime();
			this.#record(c, c.plannedSeconds);
		}
	};

	async #record(c: Running, actualSeconds: number) {
		this.saving = true;
		this.error = '';
		// Freeze it while saving, so a failed save can be retried as it was.
		this.#set({ ...c, endsAt: null, pausedRemaining: c.plannedSeconds - actualSeconds });
		try {
			this.lastSaved = await ticksApi.create({
				NodeId: c.nodeId,
				PlannedSeconds: c.plannedSeconds,
				ActualSeconds: actualSeconds,
				Note: c.note.trim() || undefined
			});
			this.#set(null);
			this.#stopTicking();
			this.version += 1;
		} catch (err) {
			this.error = err instanceof Error ? err.message : 'Failed to save the Tick.';
		} finally {
			this.saving = false;
		}
	}

	/** After a failed save: try recording the frozen timer again. */
	retry() {
		const c = this.current;
		if (c && !this.saving) this.#record(c, c.plannedSeconds - (c.pausedRemaining ?? 0));
	}

	#set(next: Running | null) {
		this.current = next;
		if (!browser) return;
		if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
		else localStorage.removeItem(STORAGE_KEY);
	}

	#startTicking() {
		if (!browser || this.#interval) return;
		this.#interval = setInterval(this.#tick, 250);
		this.#tick();
	}

	#stopTicking() {
		if (this.#interval) clearInterval(this.#interval);
		this.#interval = null;
	}

	#chime() {
		if (!browser) return;
		const title = this.current?.nodeTitle ?? 'Timer';
		try {
			const ctx = new AudioContext();
			[0, 0.25, 0.5].forEach((at) => {
				const osc = ctx.createOscillator();
				const gain = ctx.createGain();
				osc.frequency.value = 880;
				gain.gain.setValueAtTime(0.15, ctx.currentTime + at);
				gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.2);
				osc.connect(gain).connect(ctx.destination);
				osc.start(ctx.currentTime + at);
				osc.stop(ctx.currentTime + at + 0.2);
			});
		} catch {
			// No audio (autoplay rules, old browser): the page still shows it's done.
		}
		if ('Notification' in window && Notification.permission === 'granted' && document.hidden) {
			new Notification('Tick complete', { body: title });
		}
	}
}

export const timer = new TimerState();
