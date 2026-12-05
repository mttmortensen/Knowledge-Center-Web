<!--
	Seasons (board "Seasons · List"): the timeline across the top, the seasons as
	rows (↑↓ to move, ⏎ to open), and "How seasons work" beside them.
	A planned season can be started from its row when nothing else is active.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { seasonsApi } from '$lib/api/seasons';
	import { auth } from '$lib/stores/auth.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';
	import { formatDay, formatRange } from '$lib/seasons/stats';
	import type { Season } from '$lib/types/api';
	import SeasonTimeline from '$lib/components/seasons/SeasonTimeline.svelte';
	import SeasonsHelp from '$lib/components/seasons/SeasonsHelp.svelte';
	import { Button, Desk, Loading, Pill, RowCursor, Window, useKeys } from '$lib/wb';

	let seasons = $state<Season[]>([]);
	let loading = $state(true);
	let error = $state('');
	let starting = $state<number | null>(null);

	const cursor = new RowCursor('.season');
	const hasActive = $derived(seasons.some((s) => s.Status === 'Active'));
	const activeCount = $derived(seasons.filter((s) => s.Status === 'Active').length);

	async function load() {
		loading = true;
		error = '';
		try {
			seasons = await seasonsApi.getAll();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load seasons.';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function start(season: Season) {
		starting = season.SeasonId;
		error = '';
		try {
			const started = await seasonsApi.start(season.SeasonId);
			currentSeason.set(started);
			goto(`/seasons/${started.SeasonId}`);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to start the season.';
		} finally {
			starting = null;
		}
	}

	function summary(s: Season): string {
		const roles = `${s.FocusCount} focus · ${s.PassiveCount} passive`;
		if (s.Status === 'Active')
			return s.IsOverdue
				? `Day ${s.DaysElapsed} of ${s.DaysPlanned} · past planned end · ${roles}`
				: `Day ${s.DaysElapsed} of ${s.DaysPlanned} · ${s.DaysRemaining} left · ${roles}`;
		if (s.Status === 'Ended') return `${s.DaysElapsed} days · ${roles}`;
		return `${s.DaysPlanned} days · starts ${formatDay(s.PlannedStart)} · ${roles}`;
	}

	useKeys(() => [
		...cursor.keys('Open season'),
		{ key: 'F2', label: 'Plan a season', run: () => goto('/seasons/new'), disabled: auth.isDemo },
		{ key: 'Esc', label: 'Back', run: () => history.back() }
	]);
</script>

<Desk>
	{#if error}<p class="problem wide">{error}</p>{/if}

	{#if !loading && seasons.length > 0}
		<div class="desk-row">
			<div class="desk-col" style="--basis:100%">
				<Window title="Seasons · Timeline">
					<div class="pad"><SeasonTimeline {seasons} /></div>
				</Window>
			</div>
		</div>
	{/if}

	<div class="desk-row">
		<div class="desk-col" style="--basis:620px; --grow:1.4">
			<Window title="Seasons">
				{#snippet status()}{seasons.length} {seasons.length === 1 ? 'season' : 'seasons'} · {activeCount} active{/snippet}
				<div class="win-head">
					<h1>Seasons</h1>
					<div class="end">
						<Button variant="default" href="/seasons/new" disabled={auth.isDemo}>Plan a season</Button>
					</div>
				</div>
				{#if auth.isDemo}<p class="note">Planning and starting seasons are disabled in demo mode.</p>{/if}

				{#if loading}
					<Loading label="Loading seasons…" />
				{:else if seasons.length === 0}
					<p class="empty">
						No seasons yet. A season gives one or two domains your main attention for a few weeks, and keeps the
						rest passive or resting.
					</p>
				{:else}
					<div class="rows" {@attach cursor.attach}>
						{#each seasons as s (s.SeasonId)}
							<div class="season">
								<span class="state">
									{#if s.Status === 'Active' && s.IsOverdue}
										<Pill status="Active" title="Past its planned end">Overdue</Pill>
									{:else}
										<Pill status={s.Status}>{s.Status}</Pill>
									{/if}
								</span>
								<span class="info">
									<a class="name" href="/seasons/{s.SeasonId}">{s.Name}</a>
									<span class="sub">{formatRange(s)} · {summary(s)}</span>
								</span>
								<span class="buttons">
									{#if s.Status === 'Planned' && !hasActive}
										<Button
											small
											variant="default"
											onclick={() => start(s)}
											disabled={auth.isDemo || s.FocusCount === 0 || starting !== null}
											title={s.FocusCount === 0 ? 'Add a Focus domain before starting' : undefined}
										>
											{starting === s.SeasonId ? 'Starting…' : 'Start'}
										</Button>
									{/if}
									<Button small href="/seasons/{s.SeasonId}">Open</Button>
								</span>
							</div>
						{/each}
					</div>
				{/if}
			</Window>
		</div>
		<div class="desk-col" style="--basis:380px">
			<SeasonsHelp />
		</div>
	</div>
</Desk>

<style>
	.wide {
		width: 100%;
	}
	.pad {
		padding: 16px 18px;
	}
	.win-head {
		border-bottom: var(--line);
	}
	.note {
		margin: 0;
		padding: 8px 14px;
		border-bottom: var(--line-dotted);
		background: var(--note);
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.season {
		display: grid;
		grid-template-columns: 110px minmax(0, 1fr) auto;
		gap: 10px;
		align-items: center;
		padding: 10px 14px;
		border-bottom: var(--line-dotted);
		font-family: var(--font-ui);
	}
	.season:last-child {
		border-bottom: 0;
	}
	.season:hover {
		background: var(--head);
	}
	/* The keyboard cursor inverts the row; pills keep their pattern on a paper ring. */
	.season:global(.cursor),
	.season:global(.cursor):hover {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.season:global(.cursor) a {
		color: inherit;
	}
	.season:global(.cursor) :global(.pill) {
		box-shadow: 0 0 0 2px var(--sel-fg);
	}
	.info {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.name {
		color: inherit;
		font-size: 19px;
		font-weight: 700;
		text-decoration: none;
	}
	.name:hover {
		text-decoration: underline;
	}
	.sub {
		font-size: 15px;
	}
	.buttons {
		display: flex;
		gap: 8px;
		justify-content: flex-end;
	}
	@media (max-width: 560px) {
		.season {
			grid-template-columns: minmax(0, 1fr);
		}
		.buttons {
			justify-content: flex-start;
		}
	}
</style>
