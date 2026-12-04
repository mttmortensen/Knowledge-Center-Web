<script lang="ts">
	import { onMount } from 'svelte';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { domainsApi } from '$lib/api/domains';
	import { auth } from '$lib/stores/auth.svelte';
	import { timer } from '$lib/stores/timer.svelte';
	import { customMinutes, formatMinutes, MAX_MINUTES, PRESET_MINUTES } from '$lib/tracking/format';
	import type { Domain, KnowledgeNode } from '$lib/types/api';
	import { Button, Digits, ask } from '$lib/wb';

	// Demo mode can't write, so the running timer's controls stay put there.
	const locked = $derived(timer.busy || auth.isDemo);

	/**
	 * Starts and runs the focus timer. With `node` set (a KN page) the timer is
	 * for that node; otherwise a node is picked first. Only one timer can be
	 * open at a time, so if one already is, this shows that one instead.
	 *
	 * `size="lg"` is the Tracking page's version: the window is the frame, so the
	 * running timer drops its own box and the count gets big.
	 */
	let {
		node = null,
		size = 'md'
	}: { node?: { Id: number; Title: string } | null; size?: 'md' | 'lg' } = $props();

	let nodes = $state<KnowledgeNode[]>([]);
	let domains = $state<Domain[]>([]);
	let pickedNodeId = $state(0);
	let customAmount = $state<number | null>(null);
	/** The preset picked; a custom length overrides it. Nothing starts until Start. */
	let preset = $state<number | null>(null);
	let note = $state('');
	let stopNote = $state<string | null>(null);
	let loadError = $state('');

	const nodeId = $derived(node?.Id ?? pickedNodeId);
	const custom = $derived(customMinutes(customAmount));
	// A typed custom length wins over a preset; an invalid one picks nothing.
	const chosen = $derived(customAmount != null ? custom : preset);
	const canStart = $derived(!!nodeId && !!chosen && !timer.busy && !auth.isDemo);

	const session = $derived(timer.session);
	const openHere = $derived(!node || session?.NodeId === node.Id);
	const progress = $derived(
		session && timer.plannedSeconds ? Math.min(100, (100 * timer.elapsed) / timer.plannedSeconds) : 0
	);

	const groups = $derived.by(() => {
		const byDomain = new Map<number, KnowledgeNode[]>();
		for (const n of nodes) byDomain.set(n.DomainId, [...(byDomain.get(n.DomainId) ?? []), n]);
		return [...byDomain.entries()]
			.map(([domainId, members]) => ({
				label: domains.find((d) => d.DomainId === domainId)?.DomainName ?? `Domain ${domainId}`,
				nodes: members.sort((a, b) => a.Title.localeCompare(b.Title))
			}))
			.sort((a, b) => a.label.localeCompare(b.label));
	});

	onMount(async () => {
		timer.ensure();
		if (node) return;
		try {
			[nodes, domains] = await Promise.all([knowledgeNodesApi.getAll(), domainsApi.getAll()]);
		} catch (err) {
			loadError = err instanceof Error ? err.message : 'Failed to load knowledge nodes.';
		}
	});

	/* For the page's keys (the page owns the footer, so it calls these). */
	export function ready(): boolean {
		return !session && canStart;
	}
	export function startChosen() {
		if (ready() && chosen) start(chosen);
	}
	export function controllable(): boolean {
		return !!session && openHere && !locked;
	}
	export function togglePause() {
		if (!controllable()) return;
		if (timer.paused) timer.resume();
		else timer.pause();
	}
	export function stopAndSave() {
		if (controllable()) timer.stop(stopNote ?? undefined);
	}

	async function discard() {
		const yes = await ask({
			title: 'Discard this timer?',
			body: 'It is thrown away without counting, and no Tick is added.',
			confirm: 'Discard',
			cancel: 'Keep going',
			danger: true
		});
		if (yes) timer.cancel();
	}

	async function start(minutes: number) {
		if (!nodeId) return;
		await timer.start(nodeId, minutes, note);
		if (!timer.error) {
			note = '';
			stopNote = null;
			preset = null;
			customAmount = null;
		}
	}
</script>

<div class="tracking-timer" class:lg={size === 'lg'}>
	{#if timer.error}
		<p class="problem">{timer.error}</p>
	{/if}

	{#if session && openHere}
		<div class="running" class:paused={timer.paused}>
			<div class="for">
				Timer on <a href="/nodes/{session.NodeId}">{session.NodeTitle}</a>
			</div>
			<div class="count">
				<span class="seconds"><Digits text={timer.display} blink={!timer.paused} /></span>
				<span class="unit">{timer.countInSeconds ? 'seconds ' : ''}{timer.paused ? 'left · paused' : 'left'}</span>
			</div>
			<div class="bar"><span style:width="{progress}%"></span></div>
			<div class="sub">
				{formatMinutes(timer.elapsed)} of a {formatMinutes(timer.plannedSeconds)} timer
			</div>

			<input
				type="text"
				maxlength="500"
				placeholder="Note (optional): what this timer was for"
				value={stopNote ?? session.Note ?? ''}
				oninput={(e) => (stopNote = e.currentTarget.value)}
				aria-label="Note"
			/>
			<label class="check">
				<input type="checkbox" bind:checked={timer.checkInOnStop} />
				Add a Tick on {session.NodeTitle} when it's saved
			</label>

			{#if auth.isDemo}<p class="hint">Timer controls are disabled in demo mode.</p>{/if}
			<div class="row">
				{#if timer.paused}
					<Button onclick={() => timer.resume()} disabled={locked}>Resume</Button>
				{:else}
					<Button onclick={() => timer.pause()} disabled={locked}>Pause</Button>
				{/if}
				<Button
					variant="default"
					onclick={() => timer.stop(stopNote ?? undefined)}
					disabled={locked}
					title="End now and record the time it ran"
				>
					{timer.busy ? 'Saving…' : 'Stop & save'}
				</Button>
				<button class="link danger-link" onclick={discard} disabled={locked}>Discard</button>
			</div>
		</div>
	{:else if session}
		<div class="elsewhere">
			A timer is already running on
			<a href="/nodes/{session.NodeId}">{session.NodeTitle}</a>
			({timer.display}{timer.countInSeconds ? 's' : ''} left). Only one runs at a time.
			<a href="/tracking">Go to it</a>
		</div>
	{:else}
		{#if timer.lastSaved}
			<div class="saved">
				Saved: <strong>{formatMinutes(timer.lastSaved.FocusedSeconds)}</strong> on
				{timer.lastSaved.NodeTitle}{timer.lastSaved.FocusedSeconds < timer.lastSaved.PlannedMinutes * 60
					? ' (stopped early)'
					: ''}
			</div>
		{/if}

		{#if !node}
			<div class="field">
				<label for="timer-node">Knowledge Node</label>
				<select id="timer-node" bind:value={pickedNodeId}>
					<option value={0} disabled>Pick a Knowledge Node…</option>
					{#each groups as group (group.label)}
						<optgroup label={group.label}>
							{#each group.nodes as n (n.Id)}
								<option value={n.Id}>{n.Title}</option>
							{/each}
						</optgroup>
					{/each}
				</select>
				{#if loadError}<p class="hint">{loadError}</p>{/if}
			</div>
		{/if}

		<div class="field">
			<label for="timer-note">Note (optional)</label>
			<input id="timer-note" type="text" maxlength="500" placeholder="What this timer is for" bind:value={note} />
		</div>

		<div class="field">
			<span class="label">Length</span>
			<div class="presets" role="group" aria-label="Timer length">
				{#each PRESET_MINUTES as minutes (minutes)}
					<button
						type="button"
						aria-pressed={preset === minutes && customAmount == null}
						onclick={() => {
							preset = minutes;
							customAmount = null;
						}}
						title="{minutes} minutes"
					>
						<b>{minutes}</b><small>{timer.countInSeconds ? `${(minutes * 60).toLocaleString('en-US')}s` : 'min'}</small>
					</button>
				{/each}
			</div>
		</div>

		<form
			class="custom"
			onsubmit={(e) => {
				e.preventDefault();
				if (canStart && chosen) start(chosen);
			}}
		>
			<div class="field">
				<label for="timer-custom">Or a custom length (whole minutes, 1-{MAX_MINUTES})</label>
				<div class="row">
					<input id="timer-custom" type="number" min="1" max={MAX_MINUTES} step="1" placeholder="7" bind:value={customAmount} />
					<span>minutes</span>
				</div>
			</div>
			<label class="check">
				<input
					type="checkbox"
					checked={timer.countInSeconds}
					onchange={(e) => timer.setCountInSeconds(e.currentTarget.checked)}
				/>
				Count down in seconds (a 5 minute timer shows 300)
			</label>
			<div>
				<Button type="submit" variant="default" class="start" disabled={!canStart}>
					{chosen ? `Start ${formatMinutes(chosen * 60)} timer` : 'Start'}
				</Button>
			</div>
		</form>
		{#if auth.isDemo}
			<p class="hint">Starting timers is disabled in demo mode.</p>
		{:else if !nodeId}
			<p class="hint">Pick a Knowledge Node to start a timer.</p>
		{:else if !chosen}
			<p class="hint">Pick a length, then Start when you're ready.</p>
		{/if}
	{/if}
</div>

<style>
	.tracking-timer {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.field label,
	.label {
		display: block;
		margin-bottom: 4px;
		font-family: var(--font-ui);
		font-size: 16px;
		letter-spacing: 0.04em;
	}
	/* Length presets: a row of keys; the picked one is inverted. */
	.presets {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
		gap: 8px;
	}
	.presets button {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0;
		padding: 6px 4px;
		font-variant-numeric: tabular-nums;
	}
	.presets b {
		font-size: 20px;
	}
	.presets small {
		font-size: 12px;
		font-weight: 400;
	}
	.presets button[aria-pressed='true'],
	.presets button[aria-pressed='true']:hover:not(:disabled) {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.custom {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.custom .row {
		display: flex;
		align-items: center;
		gap: 10px;
		font-family: var(--font-ui);
	}
	.custom input[type='number'] {
		max-width: 110px;
	}
	.custom :global(.start) {
		min-width: 180px;
	}

	/* The running timer: a note-coloured box with the big count. */
	.running {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 12px 14px;
		border: var(--line);
		border-radius: var(--radius-win);
		background: var(--note);
	}
	.for {
		font-family: var(--font-ui);
		font-size: 16px;
	}
	.count {
		display: flex;
		align-items: baseline;
		gap: 10px;
		flex-wrap: wrap;
		font-family: var(--font-ui);
	}
	.seconds {
		font-size: 44px;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}
	.paused .seconds {
		color: var(--ash);
	}
	.unit {
		font-size: 16px;
	}
	.bar {
		height: 14px;
		border: var(--line);
		background: var(--paper);
	}
	/* Fills in whole 9px blocks, one at a time: never a smooth sweep. */
	.bar {
		padding: 2px;
	}
	.bar span {
		display: block;
		height: 100%;
		background: repeating-linear-gradient(90deg, var(--ink) 0 9px, transparent 9px 12px);
	}
	.sub {
		font-family: var(--font-ui);
		font-size: var(--text-label);
		font-variant-numeric: tabular-nums;
	}
	.running .row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 15px;
	}
	.check input {
		width: auto;
	}
	/* The Tracking page: the window is the frame; the count is the page's headline. */
	.lg .running {
		gap: 12px;
		padding: 0;
		border: 0;
		background: none;
	}
	.lg .seconds {
		font-size: 84px;
	}
	.lg .unit {
		font-size: 18px;
	}
	.lg .bar {
		height: 18px;
	}
	.lg .sub {
		font-size: 15px;
	}
	.lg .running .row {
		gap: 14px;
	}
	.saved {
		padding: 6px 12px;
		border: var(--line);
		border-left-width: 8px;
		background: var(--note);
		font-family: var(--font-ui);
	}
	.elsewhere {
		font-family: var(--font-ui);
	}
	button.link {
		margin-left: auto;
		font-family: var(--font-ui);
		font-size: 17px;
		font-weight: 600;
		padding: 0;
		border: 0;
		background: none;
		box-shadow: none;
		text-decoration: none;
	}
	button.link:hover:not(:disabled) {
		text-decoration: underline;
	}
	button.link:hover:not(:disabled) {
		background: none;
		color: inherit;
	}
	/* Discard is one of the few places alarm is allowed. */
	button.danger-link,
	button.danger-link:hover:not(:disabled) {
		color: var(--alarm);
	}
	button.danger-link:disabled {
		color: var(--ash);
	}
</style>
