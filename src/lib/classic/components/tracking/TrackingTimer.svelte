<script lang="ts">
	import { onMount } from 'svelte';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { domainsApi } from '$lib/api/domains';
	import { auth } from '$lib/stores/auth.svelte';
	import { timer } from '$lib/stores/timer.svelte';
	import { customMinutes, formatMinutes, MAX_MINUTES, PRESET_MINUTES } from '$lib/tracking/format';
	import type { Domain, KnowledgeNode } from '$lib/types/api';

	/**
	 * Starts and runs the focus timer. With `node` set (a KN page) the timer is
	 * for that node; otherwise a node is picked first. Only one timer can be
	 * open at a time, so if one already is, this shows that one instead.
	 */
	let { node = null }: { node?: { Id: number; Title: string } | null } = $props();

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

<div class="tracking-timer">
	{#if timer.error}
		<div class="error-banner">{timer.error}</div>
	{/if}

	{#if session && openHere}
		<div class="running" class:paused={timer.paused}>
			<div class="for muted">
				Timer on <a href="/nodes/{session.NodeId}">{session.NodeTitle}</a>
			</div>
			<div class="count">
				<span class="seconds">{timer.display}</span>
				<span class="unit">{timer.countInSeconds ? 'seconds ' : ''}{timer.paused ? 'left · paused' : 'left'}</span>
			</div>
			<div class="bar"><span style:width="{progress}%"></span></div>
			<div class="muted sub">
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

			<div class="row">
				{#if timer.paused}
					<button class="primary" onclick={() => timer.resume()} disabled={timer.busy}>Resume</button>
				{:else}
					<button onclick={() => timer.pause()} disabled={timer.busy}>Pause</button>
				{/if}
				<button
					class="primary"
					onclick={() => timer.stop(stopNote ?? undefined)}
					disabled={timer.busy}
					title="End now and record the time it ran"
				>
					{timer.busy ? 'Saving…' : 'Stop & save'}
				</button>
				<button
					class="link danger-link"
					onclick={() => confirm('Throw this timer away without counting it?') && timer.cancel()}
					disabled={timer.busy}>Discard</button
				>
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
				{#if loadError}<p class="muted">{loadError}</p>{/if}
			</div>
		{/if}

		<div class="field">
			<label for="timer-note">Note <span class="muted">(optional)</span></label>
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
				<label for="timer-custom">Or a custom length <span class="muted">(whole minutes, 1-{MAX_MINUTES})</span></label>
				<div class="row">
					<input id="timer-custom" type="number" min="1" max={MAX_MINUTES} step="1" placeholder="7" bind:value={customAmount} />
					<span class="muted">minutes</span>
				</div>
			</div>
			<label class="check">
				<input
					type="checkbox"
					checked={timer.countInSeconds}
					onchange={(e) => timer.setCountInSeconds(e.currentTarget.checked)}
				/>
				Count down in seconds <span class="muted">(a 5 minute timer shows 300)</span>
			</label>
			<div>
				<button type="submit" class="primary start" disabled={!canStart}>
					{chosen ? `Start ${formatMinutes(chosen * 60)} timer` : 'Start'}
				</button>
			</div>
		</form>
		{#if auth.isDemo}
			<p class="muted">Starting timers is disabled in demo mode.</p>
		{:else if !nodeId}
			<p class="muted">Pick a Knowledge Node to start a timer.</p>
		{:else if !chosen}
			<p class="muted">Pick a length, then Start when you're ready.</p>
		{/if}
	{/if}
</div>

<style>
	.tracking-timer {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.label {
		font-size: 0.85rem;
		color: var(--text-muted);
	}
	.presets {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(4.6rem, 1fr));
		gap: 0.4rem;
	}
	.presets button {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.05rem;
		padding: 0.45rem 0.3rem;
		font-variant-numeric: tabular-nums;
	}
	.presets small {
		font-size: 0.7rem;
		color: var(--text-muted);
	}
	.presets button[aria-pressed='true'] {
		border-color: var(--accent);
		background: var(--season-focus-soft);
		color: var(--accent);
	}
	.custom {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.start {
		min-width: 10rem;
	}
	.custom input[type='number'] {
		max-width: 7rem;
	}
	.running {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}
	.count {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		flex-wrap: wrap;
	}
	.seconds {
		font-size: 4rem;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
		color: var(--accent);
	}
	.paused .seconds {
		color: var(--text-muted);
	}
	.unit {
		color: var(--text-muted);
	}
	.bar {
		height: 0.5rem;
		border-radius: 4px;
		background: var(--bg-hover);
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--accent);
		transition: width 0.25s linear;
	}
	.sub {
		font-size: 0.85rem;
		font-variant-numeric: tabular-nums;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.9rem;
		color: var(--text-muted);
	}
	.check input {
		width: auto;
	}
	.saved {
		border-left: 3px solid var(--success);
		padding: 0.4rem 0.75rem;
		background: var(--bg-hover);
		border-radius: 4px;
	}
	.elsewhere {
		color: var(--text-muted);
	}
	button.link {
		background: none;
		border: 0;
		padding: 0;
		margin-left: auto;
	}
	.danger-link {
		color: var(--danger);
	}
</style>
