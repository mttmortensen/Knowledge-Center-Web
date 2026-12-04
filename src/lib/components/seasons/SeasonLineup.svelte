<!--
	A season's lineup, read-only (board "Lineup"): one row per domain, Focus first,
	then Passive, then every other live domain as Resting. A domain's note sits on
	the right in the reading face. Sits edge to edge in a <Window>; the page puts
	"Focus n of 2" in the window's status bar.
-->
<script lang="ts">
	import type { Domain, SeasonDomain } from '$lib/types/api';
	import { Button } from '$lib/wb';
	import RolePill from './RolePill.svelte';

	let {
		members,
		allDomains,
		editHref,
		canEdit = true,
		showResting = true
	}: {
		members: SeasonDomain[];
		allDomains: Domain[];
		editHref?: string;
		canEdit?: boolean;
		/** Off on an ended report, where only who was in the season matters. */
		showResting?: boolean;
	} = $props();

	const byName = (a: { DomainName: string }, b: { DomainName: string }) => a.DomainName.localeCompare(b.DomainName);
	const focus = $derived(members.filter((m) => m.Role === 'Focus').sort(byName));
	const passive = $derived(members.filter((m) => m.Role === 'Passive').sort(byName));
	const resting = $derived(
		showResting
			? allDomains.filter((d) => !d.IsArchived && !members.some((m) => m.DomainId === d.DomainId)).sort(byName)
			: []
	);
</script>

{#if editHref}
	<div class="tools">
		<Button small href={editHref} disabled={!canEdit}>Edit lineup</Button>
	</div>
{/if}

{#each [...focus, ...passive] as m (m.DomainId)}
	<div class="row">
		<RolePill role={m.Role} size="sm" />
		<a href="/domains/{m.DomainId}">{m.DomainName}</a>
		<span class="note">{m.Note ?? ''}</span>
	</div>
{/each}
{#each resting as d (d.DomainId)}
	<div class="row">
		<RolePill role="Resting" size="sm" />
		<a href="/domains/{d.DomainId}">{d.DomainName}</a>
		<span class="note"></span>
	</div>
{/each}
{#if focus.length + passive.length + resting.length === 0}
	<p class="empty">No domains in this season yet.</p>
{/if}

<style>
	.tools {
		display: flex;
		justify-content: flex-end;
		padding: 8px 14px;
		border-bottom: var(--line);
	}
	.row {
		display: grid;
		grid-template-columns: 90px minmax(0, 1fr) minmax(0, 1fr);
		gap: 10px;
		align-items: center;
		min-height: var(--row-h);
		padding: 0 14px;
		border-bottom: var(--line-dotted);
		font-family: var(--font-ui);
		font-size: var(--text-ui);
	}
	.row:last-child {
		border-bottom: 0;
	}
	.row a {
		color: var(--ink);
		text-decoration: none;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.row a:hover {
		text-decoration: underline;
	}
	.note {
		font-family: var(--font-read);
		font-size: 13px;
		color: var(--muted);
	}
	@media (max-width: 560px) {
		.row {
			grid-template-columns: 80px minmax(0, 1fr);
			padding: 6px 14px;
		}
		.note {
			grid-column: 2;
		}
	}
</style>
