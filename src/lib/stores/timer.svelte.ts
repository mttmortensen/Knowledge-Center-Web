import { browser } from '$app/environment';
import { trackingApi } from '$lib/api/tracking';
import { auth } from './auth.svelte';
import type { TrackingSession } from '$lib/types/api';
import { formatCountdown } from '$lib/tracking/format';

// The one Tracking timer. The API owns it (only one can be open, and it
// follows you between devices); this store mirrors it and counts down locally
// between syncs, from timestamps rather than interval callbacks so a throttled
// background tab stays exact.
//
// The server doesn't stop a timer when its time is up; the client does. So
// when the countdown reaches zero this records it from whatever page is open,
// adding a Tick on the node too unless that was switched off.

const RESYNC_MS = 60_000;
const SECONDS_KEY = 'kc.timer.countInSeconds';

class TimerState {
	session = $state<TrackingSession | null>(null);
	/** Epoch ms when `session` was fetched; its seconds are as of then. */
	syncedAt = $state(Date.now());
	/** Epoch ms, refreshed several times a second while a timer is open. */
	now = $state(Date.now());
	busy = $state(false);
	error = $state('');
	/** Add a Tick on the node when the timer is stopped or runs out. */
	checkInOnStop = $state(true);
	/**
	 * Count the running timer down in plain seconds (1,500) instead of a clock
	 * (25:00). Picked when setting a timer up; this device remembers it.
	 */
	countInSeconds = $state(browser && localStorage.getItem(SECONDS_KEY) === '1');
	/** The timer just recorded, until the next one starts. */
	lastSaved = $state<TrackingSession | null>(null);
	/** Bumps on every start, stop, cancel, tick-off or delete, so lists know to reload. */
	version = $state(0);

	#loadedFor: string | null = null;
	#interval: ReturnType<typeof setInterval> | null = null;
	#lastSync = 0;

	get open(): boolean {
		return this.session !== null;
	}

	get paused(): boolean {
		return this.session?.Status === 'Paused';
	}

	get plannedSeconds(): number {
		return (this.session?.PlannedMinutes ?? 0) * 60;
	}

	/** Seconds since the last sync that count as focused time. */
	#runningFor(): number {
		return this.session?.Status === 'Running' ? Math.max(0, (this.now - this.syncedAt) / 1000) : 0;
	}

	get remaining(): number {
		if (!this.session) return 0;
		return Math.max(0, Math.ceil((this.session.RemainingSeconds ?? 0) - this.#runningFor()));
	}

	/** What's left, as the timer shows it everywhere (nav chip, tab title). */
	get display(): string {
		return formatCountdown(this.remaining, this.countInSeconds);
	}

	setCountInSeconds(on: boolean) {
		this.countInSeconds = on;
		if (browser) localStorage.setItem(SECONDS_KEY, on ? '1' : '0');
	}

	get elapsed(): number {
		if (!this.session) return 0;
		return Math.min(this.plannedSeconds, Math.floor(this.session.FocusedSeconds + this.#runningFor()));
	}

	/** Loads the open timer unless it's already loaded for this login. */
	ensure(): Promise<void> {
		if (!browser || !auth.sessionKey || this.#loadedFor === auth.sessionKey) return Promise.resolve();
		return this.sync();
	}

	async sync(): Promise<void> {
		const token = auth.sessionKey;
		try {
			this.#apply(await trackingApi.getTimer());
			this.#loadedFor = token;
		} catch {
			// Keep whatever is shown; the next sync tries again.
		}
	}

	async start(nodeId: number, plannedMinutes: number, note = '') {
		await this.#run(async () => {
			this.lastSaved = null;
			this.#apply(await trackingApi.start({ NodeId: nodeId, PlannedMinutes: plannedMinutes, Note: note.trim() || undefined }));
			this.version += 1;
			// Asked on a click, so the browser shows the prompt. Used to say the
			// timer ran out when the tab isn't in front.
			if ('Notification' in window && Notification.permission === 'default') {
				Notification.requestPermission().catch(() => {});
			}
		}, 'start the timer');
	}

	pause() {
		return this.#run(async () => this.#apply(await trackingApi.pause()), 'pause the timer');
	}

	resume() {
		return this.#run(async () => this.#apply(await trackingApi.resume()), 'resume the timer');
	}

	/** Records the timer with the time it ran: early, or when it runs out. */
	stop(note?: string) {
		return this.#run(async () => {
			const saved = await trackingApi.stop({ Note: note, CheckIn: this.checkInOnStop });
			this.lastSaved = saved;
			this.#apply(null);
			this.version += 1;
		}, 'save the timer');
	}

	/** Throws the timer away without counting it. */
	cancel() {
		return this.#run(async () => {
			await trackingApi.cancel();
			this.#apply(null);
			this.version += 1;
		}, 'discard the timer');
	}

	/** Tells lists to reload, e.g. after a tick-off or a delete. */
	changed() {
		this.version += 1;
	}

	async #run(action: () => Promise<void>, what: string) {
		if (this.busy) return;
		this.busy = true;
		this.error = '';
		try {
			await action();
		} catch (err) {
			this.error = err instanceof Error ? err.message : `Failed to ${what}.`;
			// The server may have moved on (another device, or it was already
			// stopped); show what it says now.
			await this.sync();
		} finally {
			this.busy = false;
		}
	}

	#apply(session: TrackingSession | null) {
		this.session = session;
		this.syncedAt = Date.now();
		this.now = this.syncedAt;
		this.#lastSync = this.syncedAt;
		if (session) this.#startTicking();
		else this.#stopTicking();
	}

	#tick = () => {
		this.now = Date.now();
		const s = this.session;
		if (!s) return;
		if (s.Status === 'Running' && this.remaining <= 0 && !this.busy && !this.error) {
			this.#chime(s.NodeTitle);
			this.stop();
		} else if (this.now - this.#lastSync > RESYNC_MS && !this.busy) {
			this.#lastSync = this.now;
			this.sync();
		}
	};

	#startTicking() {
		if (!browser || this.#interval) return;
		this.#interval = setInterval(this.#tick, 250);
	}

	#stopTicking() {
		if (this.#interval) clearInterval(this.#interval);
		this.#interval = null;
	}

	#chime(title: string) {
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
			new Notification('Timer done', { body: title });
		}
	}
}

export const timer = new TimerState();

// Catch up as soon as the tab comes back, rather than waiting for the next resync.
if (browser) {
	document.addEventListener('visibilitychange', () => {
		if (!document.hidden && auth.sessionKey) timer.sync();
	});
}
