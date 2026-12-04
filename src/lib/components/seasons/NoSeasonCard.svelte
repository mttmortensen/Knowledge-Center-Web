<script lang="ts">
	import { onMount } from 'svelte';
	import { seasonsApi } from '$lib/api/seasons';
	import { auth } from '$lib/stores/auth.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';
	import { formatRange } from '$lib/seasons/stats';
	import type { Season } from '$lib/types/api';
	import { Button } from '$lib/wb';

	// The season section of the dashboard's Now window when none is active:
	// offers the next planned season, or planning one when there isn't any.

	let next = $state<Season | null>(null);
	let starting = $state(false);
	let error = $state('');

	onMount(async () => {
		try {
			const planned = await seasonsApi.getAll('Planned');
			next = [...planned].sort((a, b) => a.PlannedStart.localeCompare(b.PlannedStart))[0] ?? null;
		} catch {
			// Without the planned list the card still offers planning a season.
		}
	});

	async function start() {
		if (!next) return;
		starting = true;
		error = '';
		try {
			currentSeason.set(await seasonsApi.start(next.SeasonId));
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to start the season.';
		} finally {
			starting = false;
		}
	}
</script>

<div class="no-season">
	<div class="cap">No season running</div>

	{#if next}
		<p>Next up: <a href="/seasons/{next.SeasonId}">{next.Name}</a>, planned {formatRange(next)}.</p>
	{:else}
		<p>Pick one or two domains to focus on for the next few weeks.</p>
	{/if}

	{#if error}<p class="error">{error}</p>{/if}

	<div class="actions">
		{#if next}
			<Button
				variant="default"
				onclick={start}
				disabled={auth.isDemo || starting || next.FocusCount === 0}
				title={next.FocusCount === 0 ? 'Add a Focus domain before starting' : undefined}
			>
				{starting ? 'Starting…' : 'Start it'}
			</Button>
		{/if}
		<Button variant={next ? 'normal' : 'default'} href="/seasons/new" disabled={auth.isDemo}>Plan a season</Button>
		<a class="all" href="/seasons">All seasons</a>
	</div>
</div>

<style>
	.no-season {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	p {
		margin: 0;
		font-size: 14px;
	}
	.error::before {
		content: '! ';
		font-weight: 700;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	.all {
		margin-left: auto;
		font-size: 15px;
	}
</style>
