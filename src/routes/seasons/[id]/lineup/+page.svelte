<!--
	Lineup editor (boards "Season · Plan" and "Season · Overload"): every live
	domain with a Focus / Passive / Resting toggle and an optional note.

	Toggles only change the lineup on screen; Save sends the whole lineup in one
	PUT, so a focus overload warning can only come back from Save. When it does,
	"Before you do that" opens beside the lineup (FocusOverloadWindow) and the
	lineup dims and goes inert until you go back to it.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { seasonsApi } from '$lib/api/seasons';
	import { domainsApi } from '$lib/api/domains';
	import { auth } from '$lib/stores/auth.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';
	import {
		MAX_FOCUS,
		expectedOverloadLevel,
		focusCount,
		toEditorLineup,
		toLineupInput,
		type LineupEntry,
		type LineupRole
	} from '$lib/seasons/lineup';
	import type { Domain, SeasonDetails, SeasonDomainInput, SeasonOverloadWarning } from '$lib/types/api';
	import FocusOverloadWindow from '$lib/components/seasons/FocusOverloadWindow.svelte';
	import { Button, Desk, Loading, Segmented, Window, useKeys } from '$lib/wb';

	const seasonId = $derived(Number(page.params.id));
	const roles: LineupRole[] = ['Focus', 'Passive', 'Resting'];

	let season = $state<SeasonDetails | null>(null);
	let domains = $state<Domain[]>([]);
	let lineup = $state<Record<number, LineupEntry>>({});
	let loading = $state(true);
	let saving = $state(false);
	let error = $state('');
	let overload = $state<{ warning: SeasonOverloadWarning; input: SeasonDomainInput[] } | null>(null);

	const focus = $derived(focusCount(lineup));
	const level = $derived(expectedOverloadLevel(focus));

	async function load(id: number) {
		loading = true;
		error = '';
		try {
			const [s, ds] = await Promise.all([seasonsApi.getById(id), domainsApi.getAll()]);
			season = s;
			// Archived domains can't be added; ones already in the season stay listed.
			domains = ds.filter((d) => !d.IsArchived || s.Domains.some((m) => m.DomainId === d.DomainId));
			lineup = toEditorLineup(
				domains.map((d) => d.DomainId),
				s.Domains
			);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load the season.';
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load(seasonId);
	});

	function saved(updated: SeasonDetails) {
		if (updated.Status === 'Active') currentSeason.set(updated);
		goto(`/seasons/${seasonId}`);
	}

	async function save() {
		if (saving || auth.isDemo || overload) return;
		saving = true;
		error = '';
		const input = toLineupInput(lineup);
		try {
			const result = await seasonsApi.setDomains(seasonId, input);
			if ('saved' in result) saved(result.saved);
			else overload = { warning: result.warning, input };
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to save the lineup.';
		} finally {
			saving = false;
		}
	}

	useKeys(() => [
		{ key: 'Tab', label: 'Next field' },
		{ key: 'F2', label: 'Save lineup', run: save, disabled: saving || auth.isDemo || !season },
		{ key: 'Esc', label: 'Cancel', run: () => goto(`/seasons/${seasonId}`) }
	]);
</script>

<Desk>
	{#if error}<p class="problem wide">{error}</p>{/if}

	{#if loading && !season}
		<Loading label="Loading the lineup…" />
	{:else if season}
		<div class="desk-row">
			<div class="desk-col" class:dimmed={overload} style="--basis:760px; --grow:0" inert={!!overload}>
				<Window title="Lineup · {season.Name}">
					{#snippet status()}{focus} Focus · {Object.values(lineup).filter((e) => e.role === 'Passive').length} Passive{/snippet}
					{#snippet statusEnd()}<a href="/seasons/{seasonId}">‹ {season?.Name}</a>{/snippet}
					<div class="count" class:over={focus > MAX_FOCUS}>
						<span class:wb-blink={focus > MAX_FOCUS}>Focus {focus} of {MAX_FOCUS}</span>
						<span class="slots" aria-hidden="true">
							{#each { length: Math.max(MAX_FOCUS, focus) } as _, i (i)}
								<span class="slot" class:on={i < focus} class:extra={i >= MAX_FOCUS}></span>
							{/each}
						</span>
					</div>

					{#each domains as d (d.DomainId)}
						{@const entry = lineup[d.DomainId]}
						<div class="domain">
							<span class="name">
								{d.DomainName}
								{#if d.IsArchived}<span class="archived">Archived · can only be removed</span>{/if}
							</span>
							<Segmented
								label="Role for {d.DomainName}"
								options={roles.map((r) => ({
									value: r,
									label: r,
									disabled: d.IsArchived && r !== 'Resting'
								}))}
								bind:value={entry.role}
							/>
							<input
								class="note"
								type="text"
								maxlength="300"
								placeholder={entry.role === 'Resting' ? '' : 'Note (optional)'}
								aria-label="Note for {d.DomainName}"
								disabled={entry.role === 'Resting'}
								bind:value={entry.note}
							/>
						</div>
					{/each}

					<p class="foot">
						{#if focus === 0}
							A season needs at least one Focus domain before it can start.
						{:else if level > 0}
							More than {MAX_FOCUS} Focus domains asks you to confirm first. Move extras to Passive or leave them
							Resting.
						{:else}
							Passive domains stay in the season but don't count toward the Focus limit.
						{/if}
					</p>
					{#if auth.isDemo}<p class="foot">Changing the lineup is disabled in demo mode.</p>{/if}

					<div class="actions">
						<Button href="/seasons/{seasonId}">Cancel</Button>
						<Button variant="default" onclick={save} disabled={saving || auth.isDemo}>
							{saving ? 'Saving…' : 'Save lineup'}
						</Button>
					</div>
				</Window>
			</div>

			{#if overload}
				<div class="desk-col" style="--basis:520px">
					<FocusOverloadWindow
						{seasonId}
						warning={overload.warning}
						lineup={overload.input}
						onsaved={saved}
						onclose={() => (overload = null)}
					/>
				</div>
			{/if}
		</div>
	{/if}
</Desk>

<style>
	.wide {
		width: 100%;
	}
	/* Behind the overload window: still readable, clearly not the thing to touch. */
	.dimmed {
		opacity: 0.55;
	}
	.count {
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 10px 14px;
		border-bottom: var(--line);
		background: var(--head);
		font-family: var(--font-ui);
		font-size: var(--text-ui);
	}
	/* Over the limit is the overload: the count and the extra slots go alarm. */
	.count.over > span:first-child {
		/* (and blinks: alarm only ever blinks) */
		color: var(--alarm);
		font-weight: 700;
	}
	.slots {
		display: flex;
		gap: 6px;
	}
	.slot {
		width: 18px;
		height: 18px;
		border: var(--line);
		background: var(--field);
	}
	.slot.on {
		background: var(--ink);
	}
	.slot.extra {
		border-color: var(--alarm);
	}
	.slot.extra.on {
		background: var(--alarm);
	}
	.domain {
		display: grid;
		grid-template-columns: minmax(140px, 200px) auto minmax(0, 1fr);
		gap: 14px;
		align-items: center;
		padding: 8px 14px;
		border-bottom: var(--line-dotted);
		font-family: var(--font-ui);
		font-size: var(--text-ui);
	}
	.name {
		display: flex;
		flex-direction: column;
		min-width: 0;
		overflow-wrap: anywhere;
	}
	.archived {
		font-size: 13px;
	}
	.note {
		padding: 3px 8px;
		font-family: var(--font-read);
		font-size: 13px;
	}
	.note:disabled {
		visibility: hidden;
	}
	.foot {
		margin: 0;
		padding: 10px 14px;
		border-top: var(--line);
		font-family: var(--font-ui);
		font-size: 14px;
		line-height: 1.4;
	}
	.foot + .foot {
		border-top: var(--line-dotted);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 14px;
		padding: 14px;
		border-top: var(--line);
	}
	@media (max-width: 640px) {
		.domain {
			grid-template-columns: minmax(0, 1fr) auto;
		}
		.note {
			grid-column: 1 / -1;
		}
		.note:disabled {
			display: none;
		}
	}
</style>
