<!--
	Boot sequence (board "Motion · Boot"): the first time the app opens in a
	browser session it "boots": a few typed lines that report real counts,
	a progress bar, READY, then a one-frame invert flash and the app.
	About two seconds; any key or click skips it. Never under reduced motion.

	sessionStorage remembers it ran, so reloads and later pages don't repeat it.
-->
<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { statsApi } from '$lib/api/stats';
	import { currentSeason } from '$lib/stores/season.svelte';
	import { reducedMotion } from './motion';

	const KEY = 'kc-booted';

	let show = $state(false);
	let step = $state(0); // how many lines are typed so far
	let flash = $state(false);
	let nodes = $state<number | null>(null);
	let domains = $state<number | null>(null);
	const timers: ReturnType<typeof setTimeout>[] = [];

	const season = $derived(currentSeason.season);
	const seasonLine = $derived(
		!currentSeason.loaded
			? '…'
			: season
				? `${season.Name.split(':')[0]} d${season.DaysElapsed}/${season.DaysPlanned}`
				: 'none active'
	);

	// line, then the time (ms) it appears
	const schedule = [0, 260, 520, 780, 1000, 1500];

	function finish() {
		timers.forEach(clearTimeout);
		show = false;
		removeEventListener('keydown', skip, true);
		removeEventListener('pointerdown', skip, true);
	}

	// Any key or click skips, and is swallowed so it doesn't also act on the page.
	function skip(event: Event) {
		event.preventDefault();
		event.stopImmediatePropagation();
		finish();
	}

	onMount(() => {
		if (reducedMotion() || sessionStorage.getItem(KEY)) return;
		sessionStorage.setItem(KEY, '1');
		show = true;
		statsApi
			.get()
			.then((s) => {
				nodes = s.KnowledgeNodes.Active;
				domains = s.Domains.Active;
			})
			.catch(() => {});
		currentSeason.ensure().catch(() => {});

		schedule.forEach((at, i) => timers.push(setTimeout(() => (step = i + 1), at)));
		timers.push(setTimeout(() => (flash = true), 1900));
		timers.push(setTimeout(finish, 2000));
		addEventListener('keydown', skip, true);
		addEventListener('pointerdown', skip, true);
	});
	onDestroy(finish);
</script>

{#if show}
	<div class="boot" class:flash aria-hidden="true">
		<div class="lines">
			{#if step >= 1}<span class="t">KC BIOS v1.0 &nbsp;Knowledge Center</span>{/if}
			{#if step >= 2}<span class="t">memory test ......... {nodes ?? '…'} nodes OK</span>{/if}
			{#if step >= 3}<span class="t">mounting library ..... {domains ?? '…'} domains</span>{/if}
			{#if step >= 4}<span class="t">season ............... {seasonLine}</span>{/if}
			{#if step >= 5}<span class="bar"><span class="fill"></span></span>{/if}
			{#if step >= 6}<span>READY<span class="wb-cursor"></span></span>{/if}
		</div>
		<span class="skip">any key to skip</span>
	</div>
{/if}

<style>
	.boot {
		position: fixed;
		inset: 0;
		z-index: 100;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		background: var(--paper);
		color: var(--ink);
		font-family: var(--font-read);
		font-size: 15px;
		line-height: 1.8;
	}
	/* One frame of inverted screen, then the app. */
	.boot.flash {
		background: var(--ink);
		color: var(--paper);
	}
	.lines {
		display: flex;
		flex-direction: column;
		width: min(440px, calc(100vw - 40px));
	}
	/* Each line types out left to right in steps, one character at a time. */
	.t {
		overflow: hidden;
		white-space: pre;
		animation: type 240ms steps(24) both;
	}
	@keyframes type {
		from {
			max-width: 0;
		}
		to {
			max-width: 100%;
		}
	}
	.bar {
		display: block;
		height: 16px;
		margin: 6px 0;
		border: 2px solid currentColor;
		padding: 2px;
	}
	.fill {
		display: block;
		height: 100%;
		background: repeating-linear-gradient(90deg, currentColor 0 9px, transparent 9px 12px);
		animation: wb-grow 480ms steps(12) both;
	}
	.skip {
		position: absolute;
		bottom: 18px;
		font-family: var(--font-ui);
		font-size: 14px;
	}
</style>
