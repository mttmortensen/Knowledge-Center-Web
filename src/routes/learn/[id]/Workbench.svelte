<!--
	A Learn session (board "Learn · Sheet"): the sheet in a big window, and three
	small windows beside it that explain the syntax, the gutter marks and how the
	sheet edits. The header's title, topic and node edit in place: click, change,
	click away (or Enter / Esc) to save.

	The sheet owns the footer while it's mounted (its keys change as you edit), so
	the page hands it its own keys through `keys`, as LogColumns does.
-->
<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { learnApi } from '$lib/api/learn';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { DemoForbiddenError } from '$lib/api/client';
	import { auth } from '$lib/stores/auth.svelte';
	import { linkEntries } from '$lib/learn/parse';
	import LearnSheet from '$lib/components/learn/LearnSheet.svelte';
	import TopicSelect, { topicsFrom } from '$lib/components/learn/TopicSelect.svelte';
	import type { KnowledgeNode, LearnEntry, LearnSessionDetails } from '$lib/types/api';
	import { Desk, Loading, Window, ask } from '$lib/wb';

	const sessionId = $derived(Number(page.params.id));

	let session = $state<LearnSessionDetails | null>(null);
	let entries = $state<LearnEntry[]>([]);
	let nodes = $state<KnowledgeNode[]>([]);
	let topics = $state<string[] | null>(null);
	let loading = $state(true);
	let error = $state('');
	let openOnly = $state(false);
	let sheet = $state<LearnSheet>();

	// Header fields edit in place, like entries: click, type, blur to save.
	let editingField = $state<'title' | 'topic' | 'node' | null>(null);
	let fieldDraft = $state('');

	const openCount = $derived(
		[...linkEntries(entries).values()].filter((l) => l.questionStatus === 'open').length
	);

	async function load() {
		loading = true;
		error = '';
		try {
			session = await learnApi.getSession(sessionId);
			entries = session.Entries;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load session.';
		} finally {
			loading = false;
		}

		// Arriving from the open-questions list: /learn/3#entry-12
		const target = /^#entry-(\d+)$/.exec(page.url.hash)?.[1];
		if (target) {
			await tick(); // the sheet only mounts once loading is false
			sheet?.jump(Number(target));
		}
	}

	onMount(load);

	function describeError(err: unknown, fallback: string) {
		return err instanceof DemoForbiddenError
			? err.message
			: err instanceof Error
				? err.message
				: fallback;
	}

	async function startField(field: 'title' | 'topic' | 'node') {
		if (!session || auth.isDemo) return;
		if (field === 'node' && nodes.length === 0) {
			try {
				nodes = (await knowledgeNodesApi.getAll()).sort((a, b) => a.Title.localeCompare(b.Title));
			} catch (err) {
				error = describeError(err, 'Failed to load knowledge nodes.');
				return;
			}
		}
		if (field === 'topic' && topics === null) {
			try {
				topics = topicsFrom(await learnApi.getSessions());
			} catch (err) {
				error = describeError(err, 'Failed to load topics.');
				return;
			}
		}
		fieldDraft =
			field === 'title'
				? session.Title
				: field === 'topic'
					? (session.Topic ?? '')
					: String(session.NodeId ?? 0);
		editingField = field;
	}

	async function commitField() {
		const field = editingField;
		if (!session || !field) return;
		editingField = null;

		const value = fieldDraft.trim();
		if (field === 'title' && (!value || value === session.Title)) return;
		if (field === 'topic' && value === (session.Topic ?? '')) return;
		if (field === 'node' && Number(value) === (session.NodeId ?? 0)) return;

		try {
			const updated = await learnApi.updateSession(
				session.SessionId,
				field === 'title' ? { Title: value } : field === 'topic' ? { Topic: value } : { NodeId: Number(value) }
			);
			// Keep the sheet's live entries; only the header fields changed.
			session = { ...updated, Entries: entries };
			if (field === 'topic' && updated.Topic) topics = topicsFrom([...(topics ?? []).map((Topic) => ({ Topic })), updated]);
		} catch (err) {
			error = describeError(err, 'Failed to update session.');
		}
	}

	function onFieldKey(event: KeyboardEvent) {
		if (event.key === 'Enter' || event.key === 'Escape') {
			event.preventDefault();
			(event.currentTarget as HTMLElement).blur();
		}
	}

	function focusOnMount(node: HTMLElement) {
		node.focus();
		if (node instanceof HTMLInputElement) node.select();
	}

	async function exportSession() {
		if (!session) return;
		try {
			await learnApi.exportSession(session.SessionId);
		} catch (err) {
			error = describeError(err, 'Export failed.');
		}
	}

	async function deleteSession() {
		if (!session) return;
		const yes = await ask({
			title: 'Delete this session?',
			body: `“${session.Title}” and all ${entries.length} of its entries are deleted. Logs made from its entries stay.`,
			confirm: 'Delete session',
			cancel: 'Keep it',
			danger: true
		});
		if (!yes) return;
		try {
			await learnApi.deleteSession(session.SessionId);
			goto('/learn');
		} catch (err) {
			error = describeError(err, 'Failed to delete session.');
		}
	}
</script>

<svelte:head>
	<title>{session ? `${session.Title} · Learn` : 'Learn'} · KC</title>
</svelte:head>

<Desk>
	<div class="desk-col" style="--basis:760px; --grow:3">
		<Window title={session ? `Learn: ${session.Title}` : 'Learn'}>
			{#snippet status()}{entries.length} {entries.length === 1 ? 'entry' : 'entries'} · {openCount} open{/snippet}
			{#snippet statusEnd()}{auth.isDemo ? 'Read only in demo mode' : 'Esc or click away saves'}{/snippet}

			<div class="head">
				<div class="crumb"><a href="/learn">Learn</a> › <span>{session?.Title ?? '…'}</span></div>

				{#if error}<p class="problem">{error}</p>{/if}

				{#if loading}
					<Loading label="Loading the session…" />
				{:else if session}
					<div class="title-row">
						{#if editingField === 'title'}
							<input
								class="title-input"
								type="text"
								maxlength="200"
								aria-label="Session title"
								bind:value={fieldDraft}
								onblur={commitField}
								onkeydown={onFieldKey}
								use:focusOnMount
							/>
						{:else}
							<h1>
								<button type="button" class="inline-edit" onclick={() => startField('title')} disabled={auth.isDemo}>
									{session.Title}
								</button>
							</h1>
						{/if}
						<span class="started">started {new Date(session.CreatedAt).toLocaleDateString()}</span>
					</div>

					<div class="meta">
						<span>
							Topic:
							{#if editingField === 'topic'}
								<span class="meta-field">
									<TopicSelect bind:value={fieldDraft} topics={topics ?? []} autofocus ondone={commitField} />
								</span>
							{:else}
								<button type="button" class="inline-edit" onclick={() => startField('topic')} disabled={auth.isDemo}>
									{session.Topic || 'No topic'}
								</button>
							{/if}
						</span>
						<span>
							Node:
							{#if editingField === 'node'}
								<select
									class="meta-field"
									aria-label="Knowledge node"
									bind:value={fieldDraft}
									onchange={(e) => e.currentTarget.blur()}
									onblur={commitField}
									use:focusOnMount
								>
									<option value="0">No knowledge node</option>
									{#each nodes as node (node.Id)}
										<option value={String(node.Id)}>{node.Title}</option>
									{/each}
								</select>
							{:else if session.NodeId && auth.isDemo}
								<a href="/nodes/{session.NodeId}">{session.NodeTitle}</a>
							{:else}
								<button type="button" class="inline-edit" class:linked={!!session.NodeId} onclick={() => startField('node')} disabled={auth.isDemo}>
									{session.NodeTitle ?? 'No knowledge node'}
								</button>
							{/if}
						</span>
					</div>

					<div class="links">
						<button type="button" class="link" class:on={openOnly} onclick={() => (openOnly = !openOnly)}>
							{openOnly ? 'Show everything' : `Open questions (${openCount})`}
						</button>
						<button type="button" class="link" onclick={exportSession}>Export .md</button>
						{#if auth.isDemo}
							<span class="off">Delete session · not in demo</span>
						{:else}
							<button type="button" class="link" onclick={deleteSession}>Delete session</button>
						{/if}
					</div>
				{/if}
			</div>

			{#if session && !loading}
				<LearnSheet
					bind:this={sheet}
					bind:entries
					bind:openOnly
					sessionId={session.SessionId}
					nodeId={session.NodeId}
					nodeTitle={session.NodeTitle}
					readonly={auth.isDemo}
					keys={[{ key: 'Esc', label: 'Back', run: () => history.back() }]}
				/>
			{/if}
		</Window>
	</div>

	<div class="desk-col" style="--basis:300px">
		<Window title="Syntax">
			<div class="side read">
				<div><b>??</b> a question</div>
				<div><b>@answers(2)</b> a follow-up to entry #2</div>
				<div><b>```</b> a code block</div>
				<div><b>![caption](url)</b> an image</div>
				<div>anything else is a note</div>
				<p class="foot">A question stays <span class="alarm">open</span> until an entry answers it.</p>
			</div>
		</Window>
		<Window title="Gutter tags">
			<div class="side ui">
				<div class="key"><span><span class="box"></span>log</span><span>save as a log</span></div>
				<div class="key"><u>log</u><span>already saved</span></div>
				<div class="key"><span class="alarm">open</span><span>no follow-up yet</span></div>
				<div class="key"><span>answered ↓</span><span>has a follow-up</span></div>
				<div class="key"><span>↩ answers</span><span>is a follow-up</span></div>
			</div>
		</Window>
		<Window title="How the sheet works">
			<div class="side ui">
				<div>▸ Click an entry: it flips to raw markdown.</div>
				<div>▸ Click away or press Esc: saved. Clear it: deleted.</div>
				<div>▸ Click the gap between entries: insert there.</div>
				<div>▸ Click below the last entry: append.</div>
				<p class="foot">No toolbars. No buttons.</p>
			</div>
		</Window>
	</div>
</Desk>

<style>
	.head {
		padding: 18px 28px 0;
		display: flex;
		flex-direction: column;
	}
	.crumb {
		margin-bottom: 8px;
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.crumb span {
		text-decoration: underline;
	}
	.title-row {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 6px 14px;
	}
	h1 {
		margin: 0;
		font-size: 34px;
		line-height: 1.1;
		min-width: 0;
	}
	.started {
		margin-left: auto;
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.title-input {
		flex: 1 1 320px;
		font-family: var(--font-ui);
		font-size: 28px;
		font-weight: 700;
	}
	.meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 18px;
		margin-top: 6px;
		font-family: var(--font-ui);
		font-size: 16px;
	}
	.meta-field,
	.meta :global(.meta-field select),
	.meta :global(.meta-field input) {
		width: auto;
		min-width: 12rem;
		padding: 2px 8px;
		font-size: 15px;
	}
	/* Click-to-edit text: looks like text until you point at it. */
	.inline-edit {
		all: unset;
		cursor: text;
	}
	.inline-edit:hover:not(:disabled) {
		background: var(--head);
	}
	.inline-edit:disabled {
		cursor: default;
	}
	.inline-edit:focus-visible {
		outline: var(--line-dotted);
		outline-offset: 2px;
	}
	.inline-edit.linked {
		text-decoration: underline;
	}
	.links {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 20px;
		margin: 12px 0 0;
		padding: 6px 0;
		border-top: var(--line);
		border-bottom: var(--line);
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.link {
		all: unset;
		cursor: pointer;
		text-decoration: underline;
	}
	.link:hover {
		background: var(--head);
	}
	.link:focus-visible {
		outline: var(--line-dotted);
		outline-offset: 2px;
	}
	/* Showing only the open questions: the link reads as switched on. */
	.link.on {
		background: var(--sel-bg);
		color: var(--sel-fg);
		padding: 0 4px;
	}
	.off {
		color: var(--ash);
	}

	.side {
		padding: 14px 16px;
		display: flex;
		flex-direction: column;
		gap: 8px;
		line-height: 1.45;
	}
	.side.read {
		font-family: var(--font-read);
		font-size: 13px;
		gap: 10px;
	}
	.side.ui {
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.side .foot {
		margin: 0;
		padding-top: 10px;
		border-top: var(--line-dotted);
		font-family: var(--font-ui);
		font-size: 14px;
	}
	.key {
		display: flex;
		justify-content: space-between;
		gap: 10px;
	}
	.key > :last-child {
		color: var(--muted);
	}
	.key .box {
		display: inline-block;
		width: 14px;
		height: 14px;
		margin-right: 6px;
		vertical-align: -2px;
		border: var(--line);
		background: var(--field);
	}
	/* Alarm marks an open question, and nothing else on this page. */
	.alarm {
		color: var(--alarm);
		font-weight: 700;
	}
	@media (max-width: 640px) {
		.head {
			padding: 14px 14px 0;
		}
		h1 {
			font-size: 26px;
		}
	}
</style>
