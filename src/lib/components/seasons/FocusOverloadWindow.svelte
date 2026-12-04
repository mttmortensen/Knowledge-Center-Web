<!--
	"Before you do that" (board "Season · Overload"): shown beside the lineup when
	saving it comes back with a FocusOverload warning. It's a window on the desk,
	not a pop-up, so the lineup it's about stays in view (dimmed) next to it.

	Everything it says comes from the warning. It asks only for what Requires lists
	(a typed phrase, a reason, a wait), then resends the same lineup with the ack.
	The default button backs out so you can move some domains to Passive.
	The page mounts it only while there's a warning, so each warning starts clean.
-->
<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { seasonsApi } from '$lib/api/seasons';
	import { phraseMatches } from '$lib/seasons/lineup';
	import type { SeasonDetails, SeasonDomainInput, SeasonOverloadWarning } from '$lib/types/api';
	import { Button, Window, useKeys } from '$lib/wb';

	let {
		seasonId,
		warning: first,
		lineup,
		onsaved,
		onclose
	}: {
		seasonId: number;
		warning: SeasonOverloadWarning;
		/** The lineup that was refused; sent again unchanged with the ack. */
		lineup: SeasonDomainInput[];
		onsaved: (season: SeasonDetails) => void;
		/** "Move some to Passive" and Esc: back to editing the lineup. */
		onclose: () => void;
	} = $props();

	// svelte-ignore state_referenced_locally (seeded once; a refused ack swaps in a fresh warning)
	let warning = $state(first);
	let phrase = $state('');
	let reason = $state('');
	let waitLeft = $state(0);
	let saving = $state(false);
	let error = $state('');
	let timer: ReturnType<typeof setInterval> | undefined;
	let root = $state<HTMLElement>();

	const requires = $derived(warning.Requires);
	const reasonLength = $derived(reason.trim().length);
	const phraseOk = $derived(!requires.Phrase || phraseMatches(phrase, requires.Phrase));
	const reasonOk = $derived(reasonLength >= requires.ReasonMinLength);
	const ready = $derived(phraseOk && reasonOk && waitLeft === 0);

	function startWait(seconds: number) {
		clearInterval(timer);
		waitLeft = seconds;
		if (seconds <= 0) return;
		timer = setInterval(() => {
			waitLeft = Math.max(0, waitLeft - 1);
			if (waitLeft === 0) clearInterval(timer);
		}, 1000);
	}

	onMount(() => {
		startWait(first.Requires.WaitRemainingSeconds);
		// Bring it into view (it sits beside or, on a narrow screen, under the
		// lineup) and put focus on the safe choice.
		root?.scrollIntoView({ block: 'nearest' });
		root?.querySelector<HTMLElement>('button.primary')?.focus();
	});
	onDestroy(() => clearInterval(timer));

	async function confirm() {
		if (!ready || saving) return;
		saving = true;
		error = '';
		try {
			const result = await seasonsApi.setDomains(seasonId, lineup, {
				ChallengeToken: warning.ChallengeToken,
				Phrase: requires.Phrase ? phrase : undefined,
				Reason: requires.ReasonMinLength ? reason : undefined
			});
			if ('saved' in result) {
				onsaved(result.saved);
			} else {
				// A fresh challenge, with AckError saying what didn't pass. Keep what was typed.
				warning = result.warning;
				startWait(result.warning.Requires.WaitRemainingSeconds);
				error = result.warning.AckError ?? '';
			}
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to save the lineup.';
		} finally {
			saving = false;
		}
	}

	useKeys(() => [
		{ key: 'Tab', label: 'Next field' },
		{ key: 'Esc', label: 'Go back', run: onclose, disabled: saving }
	]);

	const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
</script>

<div bind:this={root}>
	<Window title="Before you do that" raised zoom>
		{#snippet status()}Focus overload · level {warning.Level} · {warning.FocusDomains.length} Focus{/snippet}
		{#snippet statusEnd()}
			{#if requires.WaitSeconds > 0}{waitLeft > 0 ? `Wait ${clock(waitLeft)}` : 'Wait done'}{/if}
		{/snippet}
		<div class="body">
			<h2>{warning.Title}</h2>
			<p class="message">{warning.Message}</p>

			{#if warning.Consequences.length > 0}
				<div>
					<p class="section-cap">What tends to happen</p>
					<ul>
						{#each warning.Consequences as c (c)}<li>{c}</li>{/each}
					</ul>
				</div>
			{/if}

			<p class="callout"><b>Suggestion:</b> {warning.Suggestion}</p>

			{#if requires.Phrase || requires.ReasonMinLength > 0}
				<div class="ack">
					{#if requires.Phrase}
						<label for="overload-phrase">Type this phrase to continue</label>
						<p class="phrase" aria-hidden="true">{requires.Phrase}</p>
						<input
							id="overload-phrase"
							type="text"
							autocomplete="off"
							spellcheck="false"
							aria-describedby="overload-phrase-hint"
							bind:value={phrase}
						/>
						<span id="overload-phrase-hint" class="sr-only">The phrase is: {requires.Phrase}</span>
					{/if}
					{#if requires.ReasonMinLength > 0}
						<label for="overload-reason">{requires.ReasonPrompt}</label>
						<textarea id="overload-reason" rows="3" bind:value={reason}></textarea>
						<!-- Alarm until the minimum is met: this window is the overload, the one place alarm belongs. -->
						<span class="counter" class:short={!reasonOk}>
							{reasonLength} / {requires.ReasonMinLength} characters
						</span>
					{/if}
				</div>
			{/if}

			{#if error}<p class="problem">{error}</p>{/if}

			<div class="actions">
				{#if requires.WaitSeconds > 0 && waitLeft > 0}
					<span class="wait">Available in {clock(waitLeft)}</span>
				{/if}
				<Button variant="danger" onclick={confirm} disabled={!ready || saving}>
					{saving ? 'Saving…' : requires.ConfirmLabel}
				</Button>
				<Button variant="default" onclick={onclose} disabled={saving}>Move some to Passive</Button>
			</div>
		</div>
	</Window>
</div>

<style>
	.body {
		padding: 20px 22px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	h2 {
		margin: 0;
		font-size: 26px;
		font-weight: 700;
		line-height: 1.15;
	}
	.message {
		margin: 0;
		font-family: var(--font-read);
		font-size: 13px;
		line-height: var(--leading-read);
	}
	.section-cap {
		margin-bottom: 6px;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
		font-family: var(--font-ui);
		font-size: 16px;
		line-height: 1.5;
	}
	li::before {
		content: '▸ ';
	}
	.callout {
		margin: 0;
	}
	.ack {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding-top: 12px;
		border-top: var(--line-dotted);
	}
	.ack label {
		margin: 0;
	}
	.phrase {
		margin: 0;
		padding: 6px 10px;
		border: var(--line);
		background: var(--note);
		font-family: var(--font-read);
		font-size: 13px;
		user-select: none;
	}
	.counter {
		align-self: flex-end;
		font-family: var(--font-ui);
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}
	.counter.short {
		color: var(--alarm);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		align-items: center;
		gap: 14px;
		padding-top: 16px;
		border-top: var(--line);
	}
	.wait {
		margin-right: auto;
		font-family: var(--font-ui);
		font-size: 15px;
	}
</style>
