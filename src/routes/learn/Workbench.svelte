<!--
	Learn (board "Learn · Sessions"): one window with two tabs, Sessions and Open
	questions. Sessions are cards you can walk with ↑↓ and open with ⏎. The topic
	filter and "Group by topic" sit beside the search; grouping uses the same
	fold-able bars as the other lists.

	New session opens its own window beside the list (F2), not a dialog: the
	board puts it there, and you can still see what sessions you already have.
-->
<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { learnApi } from '$lib/api/learn';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { DemoForbiddenError } from '$lib/api/client';
	import { auth } from '$lib/stores/auth.svelte';
	import { parseSource } from '$lib/learn/parse';
	import { renderInlineMarkdown } from '$lib/learn/render';
	import { matchesQuery } from '$lib/utils/tableFilter';
	import TopicSelect, { topicsFrom } from '$lib/components/learn/TopicSelect.svelte';
	import GroupBar from '$lib/components/GroupBar.svelte';
	import type { KnowledgeNode, LearnOpenQuestion, LearnSession } from '$lib/types/api';
	import { Button, Desk, Loading, Pill, RowCursor, Window, useKeys } from '$lib/wb';

	let sessions = $state<LearnSession[]>([]);
	let questions = $state<LearnOpenQuestion[]>([]);
	let nodes = $state<KnowledgeNode[]>([]);
	let loading = $state(true);
	let error = $state('');
	let search = $state('');
	let searchField = $state<HTMLInputElement>();
	// '' is every topic; NO_TOPIC is sessions without one. Topics are trimmed, so a
	// value with a leading space can never be a real topic.
	const NO_TOPIC = ' none';
	let topicFilter = $state('');
	let groupByTopic = $state(false);
	let collapsed = $state<Record<string, boolean>>({});

	// ?view=questions is the cross-session open-questions view.
	const view = $derived(page.url.searchParams.get('view') === 'questions' ? 'questions' : 'sessions');

	let creating = $state(false);
	let newTitle = $state('');
	let newTopic = $state('');
	let newNodeId = $state('');
	let saving = $state(false);
	let titleField = $state<HTMLInputElement>();

	const cursor = new RowCursor('.card');

	const topics = $derived(topicsFrom(sessions));
	const topicKey = (s: LearnSession) => s.Topic?.trim().toLowerCase() ?? '';

	const visibleSessions = $derived(
		sessions.filter(
			(s) =>
				matchesQuery(search, s.Title, s.Topic, s.NodeTitle) &&
				(topicFilter === '' ||
					(topicFilter === NO_TOPIC ? topicKey(s) === '' : topicKey(s) === topicFilter.toLowerCase()))
		)
	);

	// Topics A-Z, sessions without one last; each keeps the list's newest-first order.
	const topicGroups = $derived.by(() => {
		const byKey = new Map<string, { label: string; sessions: LearnSession[] }>();
		for (const s of visibleSessions) {
			const key = topicKey(s);
			if (!byKey.has(key)) {
				byKey.set(key, { label: topics.find((t) => t.toLowerCase() === key) ?? 'No topic', sessions: [] });
			}
			byKey.get(key)!.sessions.push(s);
		}
		return [...byKey.entries()]
			.sort(([a, ga], [b, gb]) => (a === '' ? 1 : b === '' ? -1 : ga.label.localeCompare(gb.label)))
			.map(([key, group]) => ({ key, ...group }));
	});

	const visibleQuestions = $derived(questions.filter((q) => matchesQuery(search, q.Source, q.SessionTitle)));
	const lastUpdate = $derived(sessions.reduce((last, s) => (s.UpdatedAt > last ? s.UpdatedAt : last), ''));
	const sortedNodes = $derived([...nodes].sort((a, b) => a.Title.localeCompare(b.Title)));

	const GROUP_KEY = 'kc.learn.groupByTopic';
	$effect(() => {
		localStorage.setItem(GROUP_KEY, groupByTopic ? '1' : '0');
	});

	async function load() {
		loading = true;
		error = '';
		try {
			[sessions, questions, nodes] = await Promise.all([
				learnApi.getSessions(),
				learnApi.getOpenQuestions(),
				knowledgeNodesApi.getAll()
			]);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load Learn sessions.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		groupByTopic = localStorage.getItem(GROUP_KEY) === '1';
		// ?new=1&node=<id> (from a Knowledge Node page) opens the form with that node picked.
		const params = page.url.searchParams;
		if (params.get('new') === '1' && !auth.isDemo) startCreating(params.get('node') ?? '');
		load();
	});

	async function startCreating(nodeId = '') {
		if (auth.isDemo) return;
		newTitle = '';
		newTopic = '';
		newNodeId = nodeId;
		creating = true;
		await tick();
		titleField?.focus();
	}

	async function createSession(event: SubmitEvent) {
		event.preventDefault();
		if (!newTitle.trim()) return;
		saving = true;
		error = '';
		try {
			const session = await learnApi.createSession({
				Title: newTitle.trim(),
				Topic: newTopic.trim() || undefined,
				NodeId: newNodeId ? Number(newNodeId) : undefined
			});
			goto(`/learn/${session.SessionId}`);
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to create session.';
		} finally {
			saving = false;
		}
	}

	const questionText = (source: string) => parseSource(source).body.split('\n')[0];
	const day = (iso: string) => new Date(iso).toLocaleDateString();

	async function focusSearch() {
		await tick();
		searchField?.focus();
		searchField?.select();
	}

	useKeys(() => [
		...cursor.keys(view === 'sessions' ? 'Open session' : 'Open question'),
		{ key: 'F2', label: 'New session', run: () => startCreating(), disabled: auth.isDemo || creating },
		{ key: 'F3', label: 'Search', run: focusSearch },
		creating
			? { key: 'Esc', label: 'Cancel', run: () => (creating = false) }
			: search
				? { key: 'Esc', label: 'Clear search', run: () => (search = '') }
				: { key: 'Esc', label: 'Back', run: () => history.back() }
	]);
</script>

{#snippet sessionCard(session: LearnSession, showTopic: boolean)}
	<a class="card" href="/learn/{session.SessionId}">
		<span class="card-title">
			<b>{session.Title}</b>
			{#if session.OpenQuestionCount}<Pill variant="question">{session.OpenQuestionCount} open</Pill>{/if}
		</span>
		<span class="card-sub">
			{[showTopic ? session.Topic || 'No topic' : null, session.NodeTitle].filter(Boolean).join(' · ')}
			{showTopic || session.NodeTitle ? '·' : ''}
			{session.EntryCount}
			{session.EntryCount === 1 ? 'entry' : 'entries'} · updated {day(session.UpdatedAt)}
		</span>
	</a>
{/snippet}

<Desk>
	<div class="desk-col" style="--basis:560px; --grow:1.3">
		<Window title={view === 'sessions' ? 'Learn' : 'Learn · Open questions'}>
			{#snippet status()}{view === 'sessions'
					? `${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}`
					: `${questions.length} open ${questions.length === 1 ? 'question' : 'questions'}`}{/snippet}
			{#snippet statusEnd()}{view === 'sessions' && lastUpdate ? `updated ${day(lastUpdate)}` : ''}{/snippet}

			<div class="win-head">
				<h1>Learn</h1>
				<div class="end">
					<Button variant="default" onclick={() => startCreating()} disabled={auth.isDemo || creating}>New session</Button>
				</div>
			</div>

			<div class="tabs" role="tablist" aria-label="Learn views">
				<a href="/learn" role="tab" aria-selected={view === 'sessions'} class:on={view === 'sessions'}>Sessions</a>
				<a href="/learn?view=questions" role="tab" aria-selected={view === 'questions'} class:on={view === 'questions'}>
					Open questions{questions.length ? ` (${questions.length})` : ''}
				</a>
			</div>

			<div class="tools">
				<label class="search">
					<span class="glyph" aria-hidden="true">⌕</span>
					<input
						type="search"
						bind:this={searchField}
						bind:value={search}
						placeholder={view === 'sessions' ? 'Search sessions' : 'Search questions'}
						aria-label="Search"
					/>
				</label>
				{#if view === 'sessions' && sessions.length > 0}
					<select aria-label="Topic" bind:value={topicFilter}>
						<option value="">All topics</option>
						{#each topics as topic (topic)}<option value={topic}>{topic}</option>{/each}
						<option value={NO_TOPIC}>No topic</option>
					</select>
					<label class="check"><input type="checkbox" bind:checked={groupByTopic} /> Group by topic</label>
				{/if}
			</div>

			{#if error}<p class="problem pad">{error}</p>{/if}

			<div class="list" {@attach cursor.attach}>
				{#if loading}
					<Loading label="Loading sessions…" />
				{:else if view === 'sessions'}
					{#if sessions.length === 0}
						<p class="empty">No sessions yet. Start one to build up a topic step by step.</p>
					{:else if visibleSessions.length === 0}
						<p class="empty">No sessions match these filters.</p>
					{:else if groupByTopic}
						<div class="groups">
							{#each topicGroups as group (group.key)}
								<section>
									<GroupBar title={group.label} count={group.sessions.length} bind:collapsed={collapsed[group.key]} />
									{#if !collapsed[group.key]}
										<div class="cards">
											{#each group.sessions as session (session.SessionId)}{@render sessionCard(session, false)}{/each}
										</div>
									{/if}
								</section>
							{/each}
						</div>
					{:else}
						<div class="cards">
							{#each visibleSessions as session (session.SessionId)}{@render sessionCard(session, true)}{/each}
						</div>
					{/if}
				{:else if questions.length === 0}
					<p class="empty">No open questions. Everything asked has a follow-up.</p>
				{:else if visibleQuestions.length === 0}
					<p class="empty">No questions match “{search}”.</p>
				{:else}
					<div class="cards">
						{#each visibleQuestions as q (q.EntryId)}
							<a class="card question" href="/learn/{q.SessionId}#entry-{q.EntryId}">
								<span class="q-text"
									><Pill variant="question">?</Pill><i>{@html renderInlineMarkdown(questionText(q.Source))}</i></span
								>
								<span class="card-sub indent">{q.SessionTitle} · {day(q.CreatedAt)}</span>
							</a>
						{/each}
					</div>
				{/if}
			</div>
		</Window>
	</div>

	{#if creating}
		<div class="desk-col" style="--basis:440px">
			<Window title="New session" zoom>
				<form class="new-form" onsubmit={createSession}>
					<div class="grid">
						<label for="learn-title">Title</label>
						<input id="learn-title" type="text" bind:this={titleField} bind:value={newTitle} maxlength="200" required />
						<label for="learn-topic">Topic</label>
						<TopicSelect bind:value={newTopic} {topics} />
						<label for="learn-node">Knowledge node</label>
						<select id="learn-node" bind:value={newNodeId}>
							<option value="">Optional label</option>
							{#each sortedNodes as node (node.Id)}<option value={String(node.Id)}>{node.Title}</option>{/each}
						</select>
					</div>
					<p class="note">A session starts empty. Write on the sheet; nothing is a template and nothing is required.</p>
					<div class="actions">
						<Button onclick={() => (creating = false)}>Cancel</Button>
						<Button type="submit" variant="default" disabled={saving || !newTitle.trim()}>
							{saving ? 'Creating…' : 'Create session'}
						</Button>
					</div>
				</form>
			</Window>
		</div>
	{/if}
</Desk>

<style>
	/* Tabs: the picked one is inverted; both stand on the rule below them. */
	.tabs {
		display: flex;
		align-items: flex-end;
		padding: 12px 14px 0;
		border-top: var(--line);
		border-bottom: var(--line);
	}
	.tabs a {
		padding: 4px 16px;
		border: var(--line);
		border-bottom: 0;
		background: var(--head);
		color: var(--ink);
		font-family: var(--font-ui);
		font-size: 17px;
		text-decoration: none;
	}
	.tabs a + a {
		margin-left: calc(-1 * var(--line-w));
	}
	.tabs a.on {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 16px;
		padding: 12px 14px;
	}
	.search {
		position: relative;
		flex: 1 1 240px;
		margin: 0;
	}
	.search .glyph {
		position: absolute;
		left: 10px;
		top: 50%;
		transform: translateY(-50%);
		font-family: var(--font-ui);
	}
	.search input {
		padding-left: 30px;
	}
	.tools select {
		width: auto;
		max-width: 14rem;
	}
	.check {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		white-space: nowrap;
	}
	.pad {
		margin: 0 14px 12px;
	}
	.cards {
		display: flex;
		flex-direction: column;
		gap: 14px;
		padding: 4px 14px 16px;
	}
	.groups .cards {
		padding-top: 14px;
	}
	/* A session: a small card with a hard shadow; the keyboard cursor inverts it. */
	.card {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 14px 16px;
		border: var(--line);
		background: var(--paper);
		box-shadow: var(--shadow-menu);
		color: var(--ink);
		text-decoration: none;
	}
	.card:hover {
		background: var(--head);
		color: var(--ink);
	}
	.card:global(.cursor),
	.card:global(.cursor):hover {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.card:global(.cursor) :global(.pill) {
		box-shadow: 0 0 0 2px var(--sel-fg);
	}
	.card-title {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
	}
	.card-title b {
		font-family: var(--font-ui);
		font-size: 22px;
	}
	.card-sub {
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.q-text {
		display: flex;
		gap: 10px;
		font-family: var(--font-read);
		font-size: 15px;
		line-height: 1.55;
	}
	.q-text :global(.pill) {
		align-self: flex-start;
		flex: none;
	}
	.indent {
		padding-left: 34px;
	}

	.new-form {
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
	.note {
		margin: 0;
		padding-top: 12px;
		border-top: var(--line-dotted);
		font-family: var(--font-read);
		font-size: 13px;
		line-height: 1.55;
	}
	.actions {
		display: flex;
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
	}
</style>
