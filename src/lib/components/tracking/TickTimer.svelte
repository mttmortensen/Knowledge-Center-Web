<script lang="ts">
	import { onMount } from 'svelte';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { domainsApi } from '$lib/api/domains';
	import { timer } from '$lib/stores/timer.svelte';
	import { customSeconds, formatSeconds, humanDuration, PRESET_MINUTES } from '$lib/tracking/format';
	import type { Domain, KnowledgeNode } from '$lib/types/api';

	/**
	 * Starts and runs a Tick. With `node` set (a KN page) the timer is for that
	 * node; otherwise a node is picked first. Only one timer runs at a time, so
	 * if one is already going this shows that one instead.
	 */
	let { node = null }: { node?: { Id: number; Title: string } | null } = $props();

	let nodes = $state<KnowledgeNode[]>([]);
	let domains = $state<Domain[]>([]);
	let pickedNodeId = $state(0);
	let customAmount = $state<number | null>(null);
	let customUnit = $state<'min' | 'sec'>('min');
	let note = $state('');
	let loadError = $state('');

	const nodeId = $derived(node?.Id ?? pickedNodeId);
	const nodeTitle = $derived(node?.Title ?? nodes.find((n) => n.Id === pickedNodeId)?.Title ?? '');
	const custom = $derived(customAmount == null ? null : customSeconds(customAmount, customUnit));

	const running = $derived(timer.current);
	const runningHere = $derived(!node || running?.nodeId === node.Id);
	const progress = $derived(
		running ? Math.min(100, (100 * timer.elapsed) / running.plannedSeconds) : 0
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
		if (node) return;
		try {
			[nodes, domains] = await Promise.all([knowledgeNodesApi.getAll(), domainsApi.getAll()]);
		} catch (err) {
			loadError = err instanceof Error ? err.message : 'Failed to load knowledge nodes.';
		}
	});

	function start(seconds: number) {
		if (!nodeId) return;
		timer.start(nodeId, nodeTitle, seconds, note);
		note = '';
	}
</script>

<div class="tick-timer">
	{#if running && runningHere}
		<div class="running" class:paused={timer.paused}>
			<div class="for muted">
				Ticking on <a href="/nodes/{running.nodeId}">{running.nodeTitle}</a>
			</div>
			<div class="count" aria-live="off">
				<span class="seconds">{timer.remaining.toLocaleString('en-US')}</span>
				<span class="unit">seconds {timer.paused ? 'left · paused' : 'left'}</span>
			</div>
			<div class="bar"><span style:width="{progress}%"></span></div>
			<div class="muted sub">
				{formatSeconds(timer.elapsed)} of {formatSeconds(running.plannedSeconds)} · {humanDuration(
					running.plannedSeconds
				)} timer
			</div>

			<input
				type="text"
				maxlength="500"
				placeholder="Note (optional): what this Tick was for"
				value={running.note}
				oninput={(e) => timer.setNote(e.currentTarget.value)}
				aria-label="Note"
			/>

			{#if timer.error}
				<div class="error-banner">
					Couldn't save the Tick: {timer.error}
				</div>
				<div class="row">
					<button class="primary" onclick={() => timer.retry()} disabled={timer.saving}>Retry save</button>
					<button class="danger" onclick={() => timer.discard()} disabled={timer.saving}>Discard</button>
				</div>
			{:else}
				<div class="row">
					{#if timer.paused}
						<button class="primary" onclick={() => timer.resume()} disabled={timer.saving}>Resume</button>
					{:else}
						<button onclick={() => timer.pause()} disabled={timer.saving}>Pause</button>
					{/if}
					<button
						class="primary"
						onclick={() => timer.stop()}
						disabled={timer.saving}
						title="End now and record the seconds it ran"
					>
						{timer.saving ? 'Saving…' : 'Stop & save'}
					</button>
					<button
						class="link danger-link"
						onclick={() => confirm('Throw this timer away without recording it?') && timer.discard()}
						disabled={timer.saving}>Discard</button
					>
				</div>
			{/if}
		</div>
	{:else if running}
		<div class="elsewhere">
			A timer is already running on
			<a href="/nodes/{running.nodeId}">{running.nodeTitle}</a>
			({formatSeconds(timer.remaining)} left). Only one runs at a time.
			<a href="/tracking">Go to it</a>
		</div>
	{:else}
		{#if timer.lastSaved}
			<div class="saved">
				Saved a Tick: <strong>{formatSeconds(timer.lastSaved.ActualSeconds)}</strong> on
				{timer.lastSaved.NodeTitle || nodeTitle}{timer.lastSaved.Completed ? '' : ' (stopped early)'}
			</div>
		{/if}

		{#if !node}
			<div class="field">
				<label for="tick-node">Knowledge Node</label>
				<select id="tick-node" bind:value={pickedNodeId}>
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
			<label for="tick-note">Note <span class="muted">(optional)</span></label>
			<input id="tick-note" type="text" maxlength="500" placeholder="What this Tick is for" bind:value={note} />
		</div>

		<div class="field">
			<span class="label">Quick start</span>
			<div class="presets">
				{#each PRESET_MINUTES as minutes (minutes)}
					<button
						type="button"
						onclick={() => start(minutes * 60)}
						disabled={!nodeId}
						title="{minutes} minutes"
					>
						<b>{(minutes * 60).toLocaleString('en-US')}</b><small>{minutes} min</small>
					</button>
				{/each}
			</div>
		</div>

		<form
			class="custom"
			onsubmit={(e) => {
				e.preventDefault();
				if (custom) start(custom);
			}}
		>
			<div class="field">
				<label for="tick-custom">Custom</label>
				<div class="row">
					<input id="tick-custom" type="number" min="1" step="any" placeholder="7" bind:value={customAmount} />
					<select bind:value={customUnit} aria-label="Unit">
						<option value="min">minutes</option>
						<option value="sec">seconds</option>
					</select>
					<button type="submit" class="primary" disabled={!nodeId || !custom}>
						Start{custom ? ` ${formatSeconds(custom)}` : ''}
					</button>
				</div>
			</div>
		</form>
		{#if !nodeId}
			<p class="muted">Pick a Knowledge Node to start a Tick.</p>
		{/if}
	{/if}
</div>

<style>
	.tick-timer {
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
	.custom input[type='number'] {
		max-width: 7rem;
	}
	.custom select {
		width: auto;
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
