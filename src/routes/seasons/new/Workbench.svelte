<!--
	Plan a season (board "Season · Plan"): name, intention and planned dates in a
	label grid. Saving creates the season as Planned and moves on to its lineup,
	where you pick the Focus and Passive domains. "How seasons work" sits beside it.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { seasonsApi } from '$lib/api/seasons';
	import { auth } from '$lib/stores/auth.svelte';
	import SeasonsHelp from '$lib/components/seasons/SeasonsHelp.svelte';
	import { Button, Desk, Window, ask, useKeys } from '$lib/wb';

	function isoDay(date: Date): string {
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
	}

	const today = new Date();
	let name = $state('');
	let intention = $state('');
	let plannedStart = $state(isoDay(today));
	let plannedEnd = $state(isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 60)));
	let saving = $state(false);
	let error = $state('');

	const days = $derived(
		Math.round((Date.parse(plannedEnd) - Date.parse(plannedStart)) / 86_400_000)
	);

	async function create(event?: SubmitEvent) {
		event?.preventDefault();
		if (!name.trim()) {
			error = 'Give the season a name.';
			return;
		}
		if (plannedEnd <= plannedStart) {
			error = 'The planned end has to be after the start.';
			return;
		}
		saving = true;
		error = '';
		try {
			const season = await seasonsApi.create({
				Name: name.trim(),
				Intention: intention.trim() || undefined,
				PlannedStart: plannedStart,
				PlannedEnd: plannedEnd
			});
			goto(`/seasons/${season.SeasonId}/lineup`);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create the season.';
		} finally {
			saving = false;
		}
	}

	async function cancel() {
		if (name.trim() || intention.trim()) {
			const yes = await ask({
				title: 'Discard this season?',
				body: 'Nothing has been saved yet.',
				confirm: 'Discard',
				cancel: 'Keep planning',
				danger: true
			});
			if (!yes) return;
		}
		goto('/seasons');
	}

	// Tab and Enter are the browser's own (Enter submits from a one-line field);
	// they're listed so the footer says how the form works.
	useKeys(() => [
		{ key: 'Tab', label: 'Next field' },
		{ key: 'Enter', label: 'Save' },
		{ key: 'Esc', label: 'Cancel', run: cancel }
	]);
</script>

<Desk>
	<div class="desk-row">
		<div class="desk-col" style="--basis:560px; --grow:1.4">
			<Window title="Plan a season">
				{#snippet status()}{days > 0 ? `${days} days planned` : 'Pick the dates'}{/snippet}
				{#snippet statusEnd()}Step 1 of 2 · then the lineup{/snippet}
				<form class="plan" onsubmit={create}>
					<div class="grid">
						<label for="season-name">Name</label>
						<!-- svelte-ignore a11y_autofocus -->
						<input
							id="season-name"
							type="text"
							maxlength="100"
							required
							autofocus
							placeholder="e.g. Winter: Machine Learning deep dive"
							bind:value={name}
						/>

						<label for="season-intention" class="top">Intention</label>
						<textarea
							id="season-intention"
							rows="3"
							placeholder="Optional. What would make this season feel worth it?"
							bind:value={intention}
						></textarea>

						<label for="season-start">Planned start</label>
						<input id="season-start" class="date" type="date" required bind:value={plannedStart} />

						<label for="season-end">Planned end</label>
						<input id="season-end" class="date" type="date" required bind:value={plannedEnd} />
					</div>

					<p class="note">A season only ends when you end it; the planned end is a target.</p>

					{#if error}<p class="problem">{error}</p>{/if}
					{#if auth.isDemo}<p class="hint">Planning seasons is disabled in demo mode.</p>{/if}

					<div class="actions">
						<Button onclick={cancel}>Cancel</Button>
						<Button type="submit" variant="default" disabled={saving || auth.isDemo}>
							{saving ? 'Creating…' : 'Next: choose domains'}
						</Button>
					</div>
				</form>
			</Window>
		</div>
		<div class="desk-col" style="--basis:380px">
			<SeasonsHelp />
		</div>
	</div>
</Desk>

<style>
	.plan {
		padding: 20px 22px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.grid {
		display: grid;
		grid-template-columns: 130px minmax(0, 1fr);
		gap: 14px;
		align-items: center;
	}
	.grid label {
		margin: 0;
	}
	.grid label.top {
		align-self: start;
		padding-top: 8px;
	}
	.date {
		width: 180px;
	}
	.note {
		margin: 0;
		padding-top: 12px;
		border-top: var(--line-dotted);
		font-family: var(--font-read);
		font-size: 13px;
		line-height: var(--leading-read);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 14px;
		padding-top: 16px;
		border-top: var(--line);
	}
	@media (max-width: 560px) {
		.grid {
			grid-template-columns: 1fr;
			gap: 6px;
		}
		.date {
			width: 100%;
		}
	}
</style>
