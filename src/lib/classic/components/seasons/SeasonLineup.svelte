<script lang="ts">
	import type { Domain, SeasonDomain } from '$lib/types/api';
	import RolePill from './RolePill.svelte';

	// Read-only lineup: Focus, Passive, and every other active domain as Resting.
	let {
		members,
		allDomains,
		editHref,
		canEdit = true
	}: { members: SeasonDomain[]; allDomains: Domain[]; editHref?: string; canEdit?: boolean } = $props();

	const focus = $derived(members.filter((m) => m.Role === 'Focus'));
	const passive = $derived(members.filter((m) => m.Role === 'Passive'));
	const resting = $derived(
		allDomains.filter((d) => !d.IsArchived && !members.some((m) => m.DomainId === d.DomainId))
	);
</script>

<div class="lineup">
	<div class="row-between">
		<h3>Lineup</h3>
		{#if editHref}
			{#if canEdit}
				<a href={editHref}><button class="small">Edit lineup</button></a>
			{:else}
				<button class="small" disabled>Edit lineup</button>
			{/if}
		{/if}
	</div>

	<!-- Weighted by role: Focus gets cards (with its notes), Passive a row of pills,
	     and Resting folds away since it's everything else. -->
	<div class="focus-cards">
		{#each focus as m (m.DomainId)}
			<a class="focus-card" href="/domains/{m.DomainId}">
				<span class="group-label">Focus</span>
				<span class="focus-name">{m.DomainName}</span>
				{#if m.Note}<span class="focus-note">{m.Note}</span>{/if}
			</a>
		{:else}
			<span class="muted">No Focus domains.</span>
		{/each}
	</div>

	<div class="tier">
		<span class="group-label">Passive · {passive.length}</span>
		{#each passive as m (m.DomainId)}
			<a href="/domains/{m.DomainId}" title={m.Note || undefined}
				><RolePill role={m.Role} label={m.DomainName} /></a
			>
		{:else}
			<span class="muted">None</span>
		{/each}
	</div>

	{#if resting.length}
		<details class="resting">
			<summary class="group-label">Resting · {resting.length}</summary>
			<div class="tier">
				{#each resting as d (d.DomainId)}
					<a href="/domains/{d.DomainId}"><RolePill role="Resting" label={d.DomainName} /></a>
				{/each}
			</div>
		</details>
	{/if}
</div>

<style>
	.lineup {
		display: flex;
		flex-direction: column;
		gap: 0.8rem;
	}
	h3 {
		margin: 0;
		font-size: 1rem;
	}
	.focus-cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 0.6rem;
	}
	.focus-card {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.7rem 0.85rem;
		border-radius: var(--radius);
		background: var(--season-focus-soft);
		border: 1px solid transparent;
		color: var(--season-focus);
	}
	.focus-card:hover {
		border-color: var(--season-focus);
	}
	.focus-card .group-label {
		color: var(--season-focus);
		opacity: 0.8;
	}
	.focus-name {
		font-weight: 600;
	}
	.focus-note {
		font-size: 0.85rem;
		color: var(--text-muted);
	}
	.tier {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
	}
	.tier > .group-label {
		margin-right: 0.35rem;
	}
	.group-label {
		font-size: 0.7rem;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--text-muted);
	}
	.resting summary {
		cursor: pointer;
		width: fit-content;
	}
	.resting summary:hover {
		color: var(--text);
	}
	.resting[open] summary {
		margin-bottom: 0.45rem;
	}
	a:hover {
		text-decoration: none;
	}
	button.small {
		padding: 0.25rem 0.6rem;
		font-size: 0.85rem;
	}
</style>
