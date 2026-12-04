<!--
	End season (board "Season · End"). Ending a season is the one moment the app
	asks you to look back: the final numbers beside the intention, then three
	short, optional questions saved together as the reflection. With a planned
	season ready, rotating ends this one and starts that one in a single step.

	It's a modal Dialog (unlike the overload window) because it's a decision
	about the whole page: nothing behind it needs to stay in reach.
	The page calls open(); `onended` gets the season that's now current.
-->
<script lang="ts">
	import { seasonsApi } from '$lib/api/seasons';
	import { CARRY_QUESTION, INTENTION_QUESTION, composeReflection, stallQuestion } from '$lib/seasons/reflection';
	import { formatRange } from '$lib/seasons/stats';
	import type { Season, SeasonDetails } from '$lib/types/api';
	import { Button, Dialog } from '$lib/wb';

	let {
		season,
		next,
		onended
	}: {
		season: SeasonDetails;
		/** The planned season to offer rotating into, if there is one. */
		next: Season | null;
		onended: (result: SeasonDetails) => void;
	} = $props();

	let isOpen = $state(false);
	let answers = $state(['', '', '']);
	let rotate = $state(true);
	let saving = $state(false);
	let error = $state('');

	const questions = $derived([INTENTION_QUESTION, stallQuestion(season.Stats), CARRY_QUESTION]);
	const rotating = $derived(rotate && !!next);

	export function open() {
		answers = ['', '', ''];
		rotate = !!next;
		error = '';
		isOpen = true;
	}

	function close() {
		if (!saving) isOpen = false;
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		error = '';
		const reflection =
			composeReflection(questions.map((question, i) => ({ question, answer: answers[i] }))) || undefined;
		try {
			const result =
				rotating && next
					? await seasonsApi.rotateTo(next.SeasonId, reflection)
					: await seasonsApi.end(season.SeasonId, reflection);
			isOpen = false;
			onended(result);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to end the season.';
		} finally {
			saving = false;
		}
	}
</script>

<Dialog
	open={isOpen}
	title="End season · {season.Name}"
	escLabel="Keep going"
	onclose={close}
	width="640px"
	keys={[
		{ key: 'Tab', label: 'Next field' },
		{ key: 'Enter', label: 'Confirm' }
	]}
>
	<form id="end-season" class="end" onsubmit={submit}>
		<div class="stats" style="--cols:3; padding:0">
			<div class="stat">
				<span class="n">{season.DaysElapsed}</span><span class="cap">Days run · {season.DaysPlanned} planned</span>
			</div>
			<div class="stat"><span class="n">{season.Stats?.FocusShare ?? 0}%</span><span class="cap">Focus share</span></div>
			<div class="stat"><span class="n">{season.Stats?.ActiveDays ?? 0}</span><span class="cap">Active days</span></div>
		</div>

		{#if season.Intention}
			<p class="intention"><span class="cap">Intention</span>{season.Intention}</p>
		{/if}

		<p class="section-cap look">Look back · all optional</p>
		{#each questions as question, i (i)}
			<label class="q">
				{question}
				<textarea rows="2" placeholder="Optional" bind:value={answers[i]}></textarea>
			</label>
		{/each}

		{#if next}
			<fieldset class="choice">
				<legend class="sr-only">After ending</legend>
				<label>
					<input type="radio" name="end-next" value={true} bind:group={rotate} />
					<span>Rotate to {next.Name} <small>· planned {formatRange(next)}</small></span>
				</label>
				<label>
					<input type="radio" name="end-next" value={false} bind:group={rotate} />
					<span>Just end it <small>· no season is active until you start one</small></span>
				</label>
			</fieldset>
		{/if}

		<p class="saved">
			Your answers are saved on the season as its reflection, the question in bold and your answer under it. The
			stats are kept as they are now, so the report won't change.
		</p>

		{#if error}<p class="problem">{error}</p>{/if}
	</form>

	{#snippet actions()}
		<Button onclick={close} disabled={saving}>Keep going</Button>
		<Button type="submit" form="end-season" variant="default" disabled={saving}>
			{saving ? 'Ending…' : rotating ? `Rotate to ${next?.Name}` : 'End season'}
		</Button>
	{/snippet}
</Dialog>

<style>
	.end {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.cap {
		font-family: var(--font-ui);
		font-size: var(--text-label);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.intention {
		margin: 0;
		padding-left: 12px;
		border-left: 4px solid var(--rule);
		font-family: var(--font-read);
		font-size: 13px;
		line-height: var(--leading-read);
	}
	.intention .cap {
		display: block;
		margin-bottom: 2px;
	}
	.look {
		padding-top: 12px;
		border-top: var(--line-dotted);
		border-bottom: 0;
	}
	.q {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin: 0;
	}
	.choice {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin: 0;
		padding: 12px 0 0;
		border: 0;
		border-top: var(--line-dotted);
	}
	.choice label {
		display: flex;
		gap: 10px;
		align-items: center;
		margin: 0;
		font-family: var(--font-ui);
		font-size: 17px;
		cursor: pointer;
	}
	.choice small {
		font-size: 14px;
	}
	.saved {
		margin: 0;
		padding-top: 10px;
		border-top: var(--line-dotted);
		font-family: var(--font-ui);
		font-size: 14px;
		line-height: 1.4;
	}
</style>
