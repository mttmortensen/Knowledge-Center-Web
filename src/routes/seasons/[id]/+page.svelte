<!--
	One season. Active and planned seasons get the overview (board "Season ·
	Overview"): the header, Lineup beside So far, where the work went beside the
	nodes, then Tracking. Ended seasons get the report (board "Season · Report"):
	intention beside reflection, the numbers on the left, drift, top nodes and the
	lineup on the right.

	SeasonStats draws one piece per call (`part`), so both layouts reuse it and
	only the windows around the pieces differ.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { seasonsApi } from '$lib/api/seasons';
	import { domainsApi } from '$lib/api/domains';
	import { auth } from '$lib/stores/auth.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';
	import { formatRange, outsideTopNode, progressPercent } from '$lib/seasons/stats';
	import { MAX_FOCUS } from '$lib/seasons/lineup';
	import { renderMarkdown } from '$lib/learn/render';
	import type { Domain, Season, SeasonDetails } from '$lib/types/api';
	import SeasonLineup from '$lib/components/seasons/SeasonLineup.svelte';
	import SeasonStats from '$lib/components/seasons/SeasonStats.svelte';
	import EndSeasonDialog from '$lib/components/seasons/EndSeasonDialog.svelte';
	import { Button, Desk, Dialog, Loading, Pill, RowCursor, SegmentedBar, Window, ask, useKeys } from '$lib/wb';

	const seasonId = $derived(Number(page.params.id));

	let season = $state<SeasonDetails | null>(null);
	let domains = $state<Domain[]>([]);
	let nextPlanned = $state<Season | null>(null);
	let loading = $state(true);
	let error = $state('');
	let busy = $state(false);
	let endDialog = $state<EndSeasonDialog>();

	let editing = $state(false);
	let editName = $state('');
	let editIntention = $state('');
	let editStart = $state('');
	let editEnd = $state('');
	let editingReflection = $state(false);
	let editReflection = $state('');

	async function load(id: number) {
		loading = true;
		error = '';
		try {
			const [s, ds, planned] = await Promise.all([
				seasonsApi.getById(id),
				domainsApi.getAll(),
				seasonsApi.getAll('Planned')
			]);
			season = s;
			domains = ds;
			// The earliest planned season is the one a rotate would start.
			nextPlanned = [...planned].sort((a, b) => a.PlannedStart.localeCompare(b.PlannedStart))[0] ?? null;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load the season.';
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load(seasonId);
	});

	function apply(updated: SeasonDetails) {
		season = updated;
		if (updated.Status === 'Active') currentSeason.set(updated);
	}

	async function run(action: () => Promise<SeasonDetails>, failure: string) {
		busy = true;
		error = '';
		try {
			apply(await action());
		} catch (err) {
			error = err instanceof Error ? err.message : failure;
		} finally {
			busy = false;
		}
	}

	function startEditing() {
		if (!season) return;
		editName = season.Name;
		editIntention = season.Intention ?? '';
		editStart = season.PlannedStart;
		editEnd = season.PlannedEnd;
		editing = true;
	}

	async function saveDetails(event: SubmitEvent) {
		event.preventDefault();
		if (!season) return;
		const ended = season.Status === 'Ended';
		await run(
			() =>
				seasonsApi.update(seasonId, {
					Name: editName.trim(),
					Intention: editIntention.trim(),
					...(ended ? {} : { PlannedStart: editStart, PlannedEnd: editEnd })
				}),
			'Failed to save the season.'
		);
		if (!error) editing = false;
	}

	async function saveReflection(event: SubmitEvent) {
		event.preventDefault();
		await run(() => seasonsApi.update(seasonId, { Reflection: editReflection.trim() }), 'Failed to save the reflection.');
		if (!error) editingReflection = false;
	}

	async function deleteSeason() {
		if (!season) return;
		const yes = await ask({
			title: 'Delete this season?',
			body: `“${season.Name}” is deleted, with its lineup and stats. Its domains and their work aren't affected.`,
			confirm: 'Delete season',
			cancel: 'Keep it',
			danger: true
		});
		if (!yes) return;
		busy = true;
		try {
			await seasonsApi.delete(seasonId);
			if (season.Status === 'Active') currentSeason.set(null);
			goto('/seasons');
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to delete the season.';
			busy = false;
		}
	}

	function onEnded(result: SeasonDetails) {
		// A rotate returns the newly started season; a plain end returns this one, ended.
		currentSeason.set(result.Status === 'Active' ? result : null);
		if (result.SeasonId !== seasonId) goto(`/seasons/${result.SeasonId}`);
		else season = result;
	}

	const nodeCursor = new RowCursor();
	const ended = $derived(season?.Status === 'Ended');
	const focusCount = $derived(season?.Domains.filter((m) => m.Role === 'Focus').length ?? 0);
	const hasStats = $derived(!!season?.Stats && season.DaysElapsed != null);
	const drift = $derived(season?.Stats ? outsideTopNode(season.Stats) : null);

	function startSeason() {
		run(() => seasonsApi.start(seasonId), 'Failed to start the season.');
	}

	useKeys(() => [
		...(hasStats ? nodeCursor.keys('Open node') : []),
		{
			key: 'F2',
			label: 'Edit lineup',
			run: () => goto(`/seasons/${seasonId}/lineup`),
			disabled: !season || ended || auth.isDemo
		},
		season?.Status === 'Planned'
			? {
					key: 'F9',
					label: 'Start season',
					run: startSeason,
					disabled: auth.isDemo || busy || season.FocusCount === 0
				}
			: {
					key: 'F9',
					label: 'End season',
					run: () => endDialog?.open(),
					disabled: season?.Status !== 'Active' || auth.isDemo || busy
				},
		{ key: 'Esc', label: 'Back', run: () => history.back() }
	]);
</script>

<svelte:head>
	<title>{season?.Name ?? 'Season'} · KC</title>
</svelte:head>

{#snippet lineupWindow()}
	{#if season}
		<Window title="Lineup">
			{#snippet status()}Focus {focusCount} of {MAX_FOCUS}{/snippet}
			<SeasonLineup
				members={season.Domains}
				allDomains={domains}
				editHref={ended ? undefined : `/seasons/${seasonId}/lineup`}
				canEdit={!auth.isDemo}
			/>
		</Window>
	{/if}
{/snippet}

{#snippet nodesWindow(title: string)}
	{#if season?.Stats && season.DaysElapsed != null}
		<Window {title}>
			<div {@attach nodeCursor.attach}>
				<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="nodes" />
			</div>
		</Window>
	{/if}
{/snippet}

<Desk>
	{#if error}<p class="problem wide">{error}</p>{/if}

	{#if loading && !season}
		<div class="wide"><Loading label="Loading the season…" /></div>
	{:else if season}
		<!-- The header: what the season is, how far in, and the buttons that change it. -->
		<div class="desk-row">
			<div class="desk-col" style="--basis:100%">
				<Window title={season.Name}>
					{#snippet status()}<a href="/seasons">◂ Seasons</a>{/snippet}
					<div class="head">
						<div class="title">
							{#if season.Status === 'Active' && season.IsOverdue}
								<Pill status="Active" size="lg" title="Past its planned end">Overdue</Pill>
							{:else}
								<Pill status={season.Status} size="lg">{season.Status}</Pill>
							{/if}
							<h1>{season.Name}</h1>
						</div>
						<p class="dates">
							{formatRange(season)} · {season.DaysPlanned} days
							{#if season.Status === 'Active'}
								· Day {season.DaysElapsed} of {season.DaysPlanned} ·
								{season.IsOverdue ? 'past the planned end' : `${season.DaysRemaining} days left`} · ends when you end it
							{/if}
						</p>

						{#if ended}
							<div class="two">
								<div class="quote">
									<span class="cap">Intention</span>
									<p>{season.Intention || 'No intention was written.'}</p>
								</div>
								<div class="quote">
									<span class="cap">
										Reflection
										{#if !editingReflection && !auth.isDemo}
											<button
												type="button"
												class="link"
												onclick={() => {
													editReflection = season?.Reflection ?? '';
													editingReflection = true;
												}}>{season.Reflection ? 'Edit' : 'Add one'}</button
											>
										{/if}
									</span>
									{#if editingReflection}
										<form class="reflect" onsubmit={saveReflection}>
											<textarea rows="6" bind:value={editReflection} aria-label="Reflection"></textarea>
											<div class="buttons">
												<Button onclick={() => (editingReflection = false)}>Cancel</Button>
												<Button type="submit" variant="default" disabled={busy}>Save</Button>
											</div>
										</form>
									{:else if season.Reflection}
										<!-- renderMarkdown escapes raw HTML, so this is safe to inject. -->
										<div class="md">{@html renderMarkdown(season.Reflection)}</div>
									{:else}
										<p>No reflection yet.</p>
									{/if}
								</div>
							</div>
						{:else if season.Intention}
							<div class="quote">
								<span class="cap">Intention</span>
								<p>{season.Intention}</p>
							</div>
						{/if}

						{#if season.Status === 'Active'}
							<SegmentedBar variant="solid" value={progressPercent(season)} max={100} height={20} label="Days elapsed" />
						{/if}

						{#if season.OverloadReason}
							<p class="callout"><b>{season.FocusCount} focus.</b> Why: {season.OverloadReason}</p>
						{/if}

						<div class="buttons">
							<Button onclick={startEditing} disabled={auth.isDemo || busy}>Edit</Button>
							{#if season.Status === 'Planned'}
								<Button
									variant="default"
									onclick={startSeason}
									disabled={auth.isDemo || busy || season.FocusCount === 0}
									title={season.FocusCount === 0 ? 'Add a Focus domain before starting' : undefined}
								>
									Start season
								</Button>
							{:else if season.Status === 'Active'}
								<Button onclick={() => endDialog?.open()} disabled={auth.isDemo || busy}>End season</Button>
							{/if}
						</div>
						{#if auth.isDemo}<p class="hint">Editing, starting and ending seasons are disabled in demo mode.</p>{/if}
					</div>
				</Window>
			</div>
		</div>

		{#if ended && season.Stats && season.DaysElapsed != null}
			<!-- The report. -->
			<div class="desk-row">
				<div class="desk-col" style="--basis:560px; --grow:1.2">
					<Window title="Where the attention went">
						<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="share" />
						<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="kpis" />
					</Window>
					<Window title="By domain">
						{#snippet status()}Resting domains with no work are not listed.{/snippet}
						<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="domains" />
					</Window>
				</div>
				<div class="desk-col" style="--basis:460px">
					{#if drift}
						<Window title="Drift">
							<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="drift" />
						</Window>
					{/if}
					{@render nodesWindow('Top Knowledge Nodes')}
					{@render lineupWindow()}
				</div>
			</div>
		{:else}
			<!-- The overview. -->
			<div class="desk-row">
				<div class="desk-col" style="--basis:540px">{@render lineupWindow()}</div>
				<div class="desk-col" style="--basis:440px">
					<Window title="So far">
						{#if season.Stats && season.DaysElapsed != null}
							<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="kpis" />
						{:else}
							<p class="empty">
								Stats start when the season does.
								{#if season.FocusCount === 0}Add at least one Focus domain to be able to start it.{/if}
							</p>
						{/if}
					</Window>
				</div>
			</div>
			{#if season.Stats && season.DaysElapsed != null}
				<div class="desk-row">
					<div class="desk-col" style="--basis:640px">
						{#if drift}
							<Window title="Drift">
								<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="drift" />
							</Window>
						{/if}
						<Window title="Where the work went">
							<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="share" />
							<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="domains" />
						</Window>
					</div>
					<div class="desk-col" style="--basis:520px">{@render nodesWindow('Knowledge Nodes')}</div>
				</div>
			{/if}
		{/if}

		{#if season.Stats?.Tracking && season.Stats.Tracking.Nodes.length > 0 && season.DaysElapsed != null}
			<div class="desk-row">
				<div class="desk-col" style="--basis:100%">
					<Window title="Tracking">
						<SeasonStats stats={season.Stats} daysElapsed={season.DaysElapsed} part="tracking" />
					</Window>
				</div>
			</div>
		{/if}

		<Dialog open={editing} title="Edit season" onclose={() => (editing = false)} width="560px">
			<form id="season-edit" class="form-stack" onsubmit={saveDetails}>
				<label>Name <input type="text" maxlength="100" required bind:value={editName} /></label>
				<label>Intention <textarea rows="3" bind:value={editIntention}></textarea></label>
				{#if !ended}
					<div class="pair">
						<label>Planned start <input type="date" required bind:value={editStart} /></label>
						<label>Planned end <input type="date" required bind:value={editEnd} /></label>
					</div>
				{/if}
			</form>
			{#snippet actions()}
				<Button variant="danger" onclick={deleteSeason} disabled={busy}>Delete season</Button>
				<span class="spacer"></span>
				<Button onclick={() => (editing = false)}>Cancel</Button>
				<Button type="submit" form="season-edit" variant="default" disabled={busy}>Save</Button>
			{/snippet}
		</Dialog>

		{#if season.Status === 'Active'}
			<EndSeasonDialog bind:this={endDialog} {season} next={nextPlanned} onended={onEnded} />
		{/if}
	{/if}
</Desk>

<style>
	.wide {
		width: 100%;
	}
	.head {
		padding: 20px 24px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
	}
	h1 {
		margin: 0;
		font-size: var(--text-display);
		line-height: 1.1;
		overflow-wrap: anywhere;
	}
	.dates {
		margin: 0;
		font-family: var(--font-ui);
		font-size: 17px;
	}
	/* Intention / reflection: the reading face behind a thick left rule. */
	.quote {
		padding-left: 12px;
		border-left: 4px solid var(--rule);
		font-family: var(--font-read);
		font-size: 14px;
		line-height: 1.55;
		max-width: 72ch;
	}
	.quote p {
		margin: 0;
	}
	.quote .md :global(p) {
		margin: 0 0 0.5rem;
	}
	.cap {
		display: flex;
		align-items: baseline;
		gap: 12px;
		margin-bottom: 2px;
		font-family: var(--font-ui);
		font-size: var(--text-label);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 20px;
		padding-top: 14px;
		border-top: var(--line-dotted);
	}
	.link {
		all: unset;
		cursor: pointer;
		text-transform: none;
		letter-spacing: 0;
		text-decoration: underline;
	}
	.reflect {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin-top: 6px;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}
	.callout {
		margin: 0;
	}
	.spacer {
		flex: 1;
	}
	.form-stack label {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin: 0;
	}
	@media (max-width: 760px) {
		.two {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
