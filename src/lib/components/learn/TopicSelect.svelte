<script lang="ts" module>
	import type { LearnSession } from '$lib/types/api';

	/** Every topic used by a session, once each (first spelling wins), A-Z. */
	export function topicsFrom(sessions: Pick<LearnSession, 'Topic'>[]): string[] {
		const byKey = new Map<string, string>();
		for (const s of sessions) {
			const topic = s.Topic?.trim();
			if (topic && !byKey.has(topic.toLowerCase())) byKey.set(topic.toLowerCase(), topic);
		}
		return [...byKey.values()].sort((a, b) => a.localeCompare(b));
	}
</script>

<script lang="ts">
	import { tick } from 'svelte';

	// A Learn session's topic: one of the topics already in use, or a new one
	// typed in. A new topic joins the list once a session uses it.

	const NEW = '\u0000new';

	let {
		value = $bindable(''),
		topics,
		id = 'learn-topic',
		autofocus = false,
		ondone
	}: {
		/** '' for no topic. */
		value: string;
		topics: string[];
		id?: string;
		autofocus?: boolean;
		/** Called once a choice is made: a topic picked, or a new one entered. For edit-in-place. */
		ondone?: () => void;
	} = $props();

	let adding = $state(false);
	let draft = $state('');
	let select = $state<HTMLSelectElement>();
	let input = $state<HTMLInputElement>();

	// A topic that isn't in the list yet (just typed, or from an older session) still shows.
	const options = $derived(
		value && !topics.some((t) => t.toLowerCase() === value.toLowerCase()) ? [...topics, value].sort((a, b) => a.localeCompare(b)) : topics
	);

	$effect(() => {
		if (autofocus) select?.focus();
	});

	async function onSelect(event: Event) {
		const picked = (event.currentTarget as HTMLSelectElement).value;
		if (picked === NEW) {
			adding = true;
			draft = '';
			await tick();
			input?.focus();
			return;
		}
		value = picked;
		ondone?.();
	}

	function finishAdding(keep: boolean) {
		if (!adding) return;
		adding = false;
		const typed = draft.trim();
		if (keep && typed) {
			// Reuse an existing topic's spelling rather than making a near-duplicate.
			value = topics.find((t) => t.toLowerCase() === typed.toLowerCase()) ?? typed;
		}
		ondone?.();
	}

	function onKey(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			event.preventDefault();
			finishAdding(true);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			finishAdding(false);
		}
	}
</script>

{#if adding}
	<input
		{id}
		bind:this={input}
		type="text"
		maxlength="200"
		placeholder="New topic"
		aria-label="New topic"
		bind:value={draft}
		onkeydown={onKey}
		onblur={() => finishAdding(true)}
	/>
{:else}
	<select {id} bind:this={select} value={value} onchange={onSelect} onblur={() => {
		// Picking "New topic" swaps the select for the input; that isn't a choice yet.
		if (!adding) ondone?.();
	}}>
		<option value="">No topic</option>
		{#each options as topic (topic)}
			<option value={topic}>{topic}</option>
		{/each}
		<option value={NEW}>+ New topic…</option>
	</select>
{/if}
