<!--
	Pills say what something *is* without colour. Each variant is a pattern:

	  Season roles       focus = solid · passive = hatched · resting = dotted
	                     outside = dashed light hatch
	  Season state       active = solid · planned = dashed · ended = grey
	  Action status      open = outline · closed = solid · stopped = dashed
	  Node status        mastered = solid · learning, exploring = outline
	  Domain status      inactive = dashed · archived = grey
	  Live / misc        live = marching hatch (running timer) · outline (default)
	  question           the square alarm tag for an open Learn question

	Prefer `role` / `status` when you have the API value; `variant` for the rest.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	type Variant =
		| 'outline'
		| 'solid'
		| 'dashed'
		| 'dotted'
		| 'hatch'
		| 'lite'
		| 'grey'
		| 'live'
		| 'question';

	interface Props {
		variant?: Variant;
		/** Season role name from the API: Focus, Passive, Resting, Outside. */
		role?: string;
		/** Action status or season state: Open, Closed, Stopped early, Active, Planned, Ended. */
		status?: string;
		/** Blink (a timer that needs you). Open questions always blink. */
		blink?: boolean;
		size?: 'sm' | 'md' | 'lg';
		title?: string;
		children: Snippet;
	}

	let { variant, role, status, blink = false, size = 'md', title, children }: Props = $props();

	const ROLE: Record<string, Variant> = {
		focus: 'solid',
		passive: 'hatch',
		resting: 'dotted',
		rest: 'dotted',
		outside: 'lite'
	};
	const STATUS: Record<string, Variant> = {
		open: 'outline',
		closed: 'solid',
		completed: 'solid',
		'ran to zero': 'solid',
		'stopped early': 'dashed',
		stopped: 'dashed',
		cancelled: 'dashed', // a timer stopped before zero
		running: 'live',
		paused: 'outline',
		active: 'solid',
		planned: 'dashed',
		ended: 'grey',
		archived: 'grey',
		// Knowledge node status: only Mastered is filled in.
		mastered: 'solid',
		learning: 'outline',
		exploring: 'outline',
		// Domain status (Active is passed as variant="outline": "active" here means a season).
		inactive: 'dashed'
	};

	const resolved = $derived<Variant>(
		variant ??
			(role ? ROLE[role.toLowerCase()] : undefined) ??
			(status ? STATUS[status.toLowerCase()] : undefined) ??
			'outline'
	);
</script>

<!-- An open question needs you, so it blinks (alarm only ever blinks). -->
<span class="pill {resolved} {size}" class:wb-blink={blink || resolved === 'question'} {title}>{@render children()}</span>

<style>
	.pill {
		display: inline-block;
		padding: 0 9px;
		border: var(--line);
		border-radius: var(--radius-pill);
		background: var(--paper);
		font-family: var(--font-ui);
		font-size: var(--text-label);
		letter-spacing: 0.04em;
		line-height: 1.35;
		white-space: nowrap;
		vertical-align: middle;
	}
	.sm {
		font-size: 13px;
	}
	.lg {
		font-size: 17px;
		font-weight: 600;
		padding: 0 14px;
	}
	.solid {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.dashed {
		border-style: dashed;
	}
	.dotted {
		border-style: dotted;
	}
	.hatch {
		background: repeating-linear-gradient(135deg, var(--paper) 0 3px, var(--desk-dot) 3px 5px);
	}
	.lite {
		border-style: dashed;
		background: repeating-linear-gradient(135deg, var(--paper) 0 5px, var(--ash-soft) 5px 6px);
	}
	.grey {
		background: var(--desk);
	}
	/* Running timer: the hatch marches one tile per second. */
	.live {
		background: repeating-linear-gradient(135deg, var(--paper) 0 3px, var(--desk-dot) 3px 5px) 0 0 / 20px 20px;
		animation: wb-march var(--t-loop) steps(5) infinite;
		font-weight: 600;
	}
	.question {
		border-radius: 0;
		border-color: var(--alarm);
		color: var(--alarm);
		font-weight: 700;
		padding: 0 6px;
	}
</style>
