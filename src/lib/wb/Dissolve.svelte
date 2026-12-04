<!--
	Page change = dither dissolve (board "Motion · Page change"). Sits over the
	desk, under the menu bar and the F-key bar. On a change of page it covers
	the desk 25 → 50 → 75 → 100% ink, the new page swaps in under full ink (so
	you never see a half-drawn page), then it clears the same way back.

	SvelteKit's onNavigate holds the navigation until the returned promise
	resolves; the function it resolves to runs once the new page is in the DOM.
	Same-page changes (a ?query or #hash) don't dissolve, and neither does
	anything under reduced motion.
-->
<script lang="ts">
	import { onNavigate } from '$app/navigation';
	import { reducedMotion, token } from './motion';

	let phase = $state<'idle' | 'in' | 'out'>('idle');
	let run = 0;

	onNavigate((nav) => {
		if (reducedMotion() || nav.willUnload || !nav.from || !nav.to) return;
		if (nav.from.url.pathname === nav.to.url.pathname) return;

		const half = token('--t-dissolve', 700) / 2;
		const mine = ++run;
		phase = 'in';
		// A cancelled or failed navigation must not leave the desk inked over.
		nav.complete.catch(() => {
			if (run === mine) phase = 'idle';
		});

		return new Promise<() => void>((resolve) => {
			setTimeout(
				() =>
					resolve(() => {
						if (run !== mine) return;
						phase = 'out';
						setTimeout(() => {
							if (run === mine) phase = 'idle';
						}, half);
					}),
				half
			);
		});
	});
</script>

{#if phase !== 'idle'}
	<div class="dissolve {phase}" aria-hidden="true"></div>
{/if}

<style>
	.dissolve {
		position: absolute;
		inset: 0;
		z-index: 40;
		pointer-events: none;
		animation-duration: calc(var(--t-dissolve) / 2);
		animation-timing-function: step-end;
		animation-fill-mode: forwards;
	}
	.in {
		animation-name: dither-in;
	}
	.out {
		animation-name: dither-out;
	}
	/* Four frames each way: dots, checker, inverted dots, solid. */
	@keyframes dither-in {
		0% {
			background: transparent;
		}
		25% {
			background: radial-gradient(var(--ink) 1px, transparent 1.4px) 0 0 / 4px 4px;
		}
		50% {
			background:
				linear-gradient(45deg, var(--ink) 25%, transparent 25%, transparent 75%, var(--ink) 75%) 0 0 / 4px 4px,
				linear-gradient(45deg, var(--ink) 25%, transparent 25%, transparent 75%, var(--ink) 75%) 2px 2px / 4px 4px;
		}
		75% {
			background: radial-gradient(var(--paper) 1px, transparent 1.4px) 0 0 / 4px 4px var(--ink);
		}
		100% {
			background: var(--ink);
		}
	}
	@keyframes dither-out {
		0% {
			background: var(--ink);
		}
		25% {
			background: radial-gradient(var(--paper) 1px, transparent 1.4px) 0 0 / 4px 4px var(--ink);
		}
		50% {
			background:
				linear-gradient(45deg, var(--ink) 25%, transparent 25%, transparent 75%, var(--ink) 75%) 0 0 / 4px 4px,
				linear-gradient(45deg, var(--ink) 25%, transparent 25%, transparent 75%, var(--ink) 75%) 2px 2px / 4px 4px;
		}
		75% {
			background: radial-gradient(var(--ink) 1px, transparent 1.4px) 0 0 / 4px 4px;
		}
		100% {
			background: transparent;
		}
	}
</style>
