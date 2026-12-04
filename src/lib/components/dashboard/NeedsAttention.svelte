<!--
	Dashboard "Needs attention": the newest open Learn question and the oldest open
	action. The question gets the alarm tag: open questions are one of the few
	things allowed to be red.
-->
<script lang="ts">
	import type { ActionItem, LearnOpenQuestion, LearnSession } from '$lib/types/api';
	import { parseSource } from '$lib/learn/parse';
	import { Pill, Window } from '$lib/wb';

	interface Props {
		questions: LearnOpenQuestion[];
		sessions: LearnSession[];
		openActions: ActionItem[];
		loading: boolean;
	}

	let { questions, sessions, openActions, loading }: Props = $props();

	const question = $derived(
		[...questions].sort((a, b) => b.CreatedAt.localeCompare(a.CreatedAt))[0] ?? null
	);
	const questionNode = $derived(
		question ? sessions.find((s) => s.SessionId === question.SessionId)?.NodeTitle : null
	);
	const oldestAction = $derived(
		[...openActions].sort((a, b) => a.CreatedAt.localeCompare(b.CreatedAt))[0] ?? null
	);

	/** First line of the question, without its ?? marker or markdown emphasis. */
	function questionText(source: string): string {
		return parseSource(source).body.split('\n')[0].replace(/[*_`]/g, '').trim();
	}

	const day = (iso: string) => new Date(iso).toLocaleDateString('en-US');
</script>

<Window title="Needs attention">
	<div class="item">
		<div class="cap">
			Open question · Learn{questions.length > 1 ? ` · ${questions.length} open` : ''}
		</div>
		{#if question}
			<a class="question" href="/learn/{question.SessionId}">
				<Pill variant="question" blink>?</Pill>
				<i>{questionText(question.Source)}</i>
			</a>
			<div class="sub">{question.SessionTitle}{questionNode ? ` · ${questionNode}` : ''}</div>
		{:else}
			<div class="sub">{loading ? 'Loading…' : 'No open questions.'}</div>
		{/if}
	</div>

	<div class="item">
		<div class="cap">Oldest open action{openActions.length ? ` · ${openActions.length} open` : ''}</div>
		{#if oldestAction}
			<a class="action" href="/actions/{oldestAction.Id}">{oldestAction.ActionText}</a>
			<div class="sub">{day(oldestAction.CreatedAt)}</div>
		{:else}
			<div class="sub">{loading ? 'Loading…' : 'No open actions.'}</div>
		{/if}
	</div>
</Window>

<style>
	.item {
		padding: 14px 18px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.item + .item {
		border-top: var(--line-dotted);
	}
	.cap {
		margin-bottom: 2px;
	}
	.question {
		font-family: var(--font-read);
		font-size: 13px;
		line-height: 1.5;
		text-decoration: none;
	}
	.question:hover i {
		text-decoration: underline;
	}
	.question:hover {
		background: none;
		color: inherit;
	}
	.action {
		font-size: 16px;
		text-decoration: none;
	}
	.action:hover {
		text-decoration: underline;
	}
	.sub {
		font-size: 14px;
	}
</style>
