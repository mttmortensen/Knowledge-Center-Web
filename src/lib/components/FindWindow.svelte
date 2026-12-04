<!--
	The Find window (board "Tags · Find"): one box that searches knowledge nodes,
	logs and tags at once. Tick which kinds to include. Matches are highlighted by
	inverting the matched letters; ↑↓ move through results (also while typing),
	⏎ opens the selected one.

	"Open questions only" swaps the kinds for Learn's open questions: the questions
	still waiting for a follow-up, across every session. Opening one jumps to it
	on its session's sheet.

	It searches what the page has already loaded, in the browser: no new API.
	The page passes its own keys in, because this window's key scope replaces the
	page's while it's mounted (same pattern as LogColumns).
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { comicTitle } from '$lib/utils/comicTitle';
	import { parseSource } from '$lib/learn/parse';
	import type { KnowledgeNode, LearnOpenQuestion, LogEntry, TagListItem } from '$lib/types/api';
	import { Window, useKeys, type KeyBinding } from '$lib/wb';

	let {
		nodes,
		logs,
		tags,
		questions = [],
		keys = [],
		onpicktag
	}: {
		nodes: KnowledgeNode[];
		logs: LogEntry[];
		tags: TagListItem[];
		/** Learn's open questions, for "Open questions only". */
		questions?: LearnOpenQuestion[];
		keys?: KeyBinding[];
		/** A tag result selects it in the cloud instead of navigating. */
		onpicktag?: (tag: TagListItem) => void;
	} = $props();

	let query = $state('');
	let kinds = $state({ nodes: true, logs: true, tags: false });
	let questionsOnly = $state(false);
	let index = $state(0);
	let field: HTMLInputElement | undefined = $state();

	type Result = { kind: 'KN' | 'Log' | 'Tag' | '?'; key: string; title: string; sub: string; open: () => void };

	const nodeTitle = $derived(new Map(nodes.map((n) => [n.Id, n.Title])));
	const plain = (md: string) => md.replace(/[#*_`>[\]()!]/g, ' ').replace(/\s+/g, ' ');

	const results = $derived.by((): Result[] => {
		const q = query.trim().toLowerCase();
		if (q.length < 2) return [];
		const has = (s: string | null | undefined) => !!s && s.toLowerCase().includes(q);
		const out: Result[] = [];
		if (questionsOnly) {
			for (const q of questions) {
				// Drop the inline markdown marks (`code`, *em*) so the text reads like the sheet.
				const text = parseSource(q.Source).body.replace(/[`*_]/g, '').replace(/\s+/g, ' ').trim();
				if (has(text) || has(q.SessionTitle)) {
					const when = new Date(q.CreatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
					out.push({
						kind: '?',
						key: `q${q.EntryId}`,
						title: text,
						sub: `${q.SessionTitle} · ${when}`,
						open: () => goto(`/learn/${q.SessionId}#entry-${q.EntryId}`)
					});
				}
			}
			return out.slice(0, 60);
		}
		if (kinds.nodes) {
			for (const n of nodes) {
				if (has(n.Title)) out.push({ kind: 'KN', key: `n${n.Id}`, title: n.Title, sub: `${n.NodeType} · ${n.Status}`, open: () => goto(`/nodes/${n.Id}`) });
				else if (has(n.Description))
					out.push({ kind: 'KN', key: `n${n.Id}`, title: n.Title, sub: snippet(n.Description, q), open: () => goto(`/nodes/${n.Id}`) });
			}
		}
		if (kinds.logs) {
			for (const l of logs) {
				const title = l.Title || comicTitle(l.LogId);
				const when = new Date(l.EntryDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
				const where = `${nodeTitle.get(l.NodeId) ?? 'Node'} · ${when}`;
				if (has(title)) out.push({ kind: 'Log', key: `l${l.LogId}`, title, sub: where, open: () => goto(`/logs/${l.LogId}`) });
				else if (has(l.Content))
					out.push({ kind: 'Log', key: `l${l.LogId}`, title, sub: `${where} · ${snippet(plain(l.Content), q)}`, open: () => goto(`/logs/${l.LogId}`) });
			}
		}
		if (kinds.tags) {
			for (const t of tags) {
				if (has(t.Name))
					out.push({
						kind: 'Tag',
						key: `t${t.TagId}`,
						title: t.Name,
						sub: `${t.UsageCount} ${t.UsageCount === 1 ? 'log' : 'logs'}`,
						open: () => onpicktag?.(t)
					});
			}
		}
		return out.slice(0, 60);
	});

	/** "…the words around the match…" */
	function snippet(text: string, q: string): string {
		const at = text.toLowerCase().indexOf(q);
		if (at < 0) return '';
		const start = Math.max(0, at - 30);
		return `${start > 0 ? '…' : ''}${text.slice(start, at + q.length + 40).trim()}…`;
	}

	/** Splits text into [before, match, after] pieces for highlighting. */
	function parts(text: string): { t: string; hit: boolean }[] {
		const q = query.trim().toLowerCase();
		const at = q ? text.toLowerCase().indexOf(q) : -1;
		if (at < 0) return [{ t: text, hit: false }];
		return [
			{ t: text.slice(0, at), hit: false },
			{ t: text.slice(at, at + q.length), hit: true },
			{ t: text.slice(at + q.length), hit: false }
		];
	}

	// New results start at the top.
	$effect(() => {
		results;
		index = 0;
	});

	function move(by: 1 | -1) {
		if (!results.length) return;
		index = Math.min(results.length - 1, Math.max(0, index + by));
		document.getElementById(`find-${index}`)?.scrollIntoView({ block: 'nearest' });
	}

	export function focus() {
		field?.focus();
		field?.select();
	}

	useKeys(() => [
		...keys,
		{ key: 'ArrowDown', display: '↑↓', label: 'Results', run: () => move(1), inInput: true, disabled: !results.length },
		{ key: 'ArrowUp', run: () => move(-1), inInput: true },
		{ key: 'Enter', label: 'Open', run: () => results[index]?.open(), inInput: true, disabled: !results.length }
	]);
</script>

<Window title="Find">
	{#snippet status()}{query.trim().length < 2 ? 'Type at least 2 letters' : `${results.length} ${results.length === 1 ? 'match' : 'matches'}`}{/snippet}
	<div class="search">
		<span class="glyph" aria-hidden="true">⌕</span>
		<input
			type="search"
			bind:this={field}
			bind:value={query}
			placeholder={questionsOnly ? 'Find in open questions…' : 'Find in nodes, logs and tags…'}
			aria-label="Find"
			aria-controls="find-results"
			aria-activedescendant={results.length ? `find-${index}` : undefined}
		/>
	</div>
	<div class="kinds">
		<label><input type="checkbox" bind:checked={kinds.nodes} disabled={questionsOnly} /> KNs</label>
		<label><input type="checkbox" bind:checked={kinds.logs} disabled={questionsOnly} /> Logs</label>
		<label><input type="checkbox" bind:checked={kinds.tags} disabled={questionsOnly} /> Tags</label>
		<label><input type="checkbox" bind:checked={questionsOnly} /> Open questions only</label>
	</div>

	{#if query.trim().length >= 2}
		<div class="head">{results.length} {results.length === 1 ? 'match' : 'matches'}</div>
		<div class="results" id="find-results" role="listbox" aria-label="Matches">
			{#each results as r, i (r.key)}
				<button
					type="button"
					role="option"
					id="find-{i}"
					aria-selected={i === index}
					class="res"
					class:on={i === index}
					onmouseenter={() => (index = i)}
					onclick={r.open}
				>
					<span class="text">
						<span class="title">{#each parts(r.title) as p, j (j)}{#if p.hit}<mark>{p.t}</mark>{:else}{p.t}{/if}{/each}</span>
						<span class="sub">{#each parts(r.sub) as p, j (j)}{#if p.hit}<mark>{p.t}</mark>{:else}{p.t}{/if}{/each}</span>
					</span>
					<span class="kind">{#if r.kind === '?'}<span class="q">?</span>{:else}{r.kind}{/if}</span>
				</button>
			{:else}
				<p class="none">Nothing matches “{query.trim()}”.</p>
			{/each}
		</div>
	{/if}
</Window>

<style>
	.search {
		position: relative;
		padding: 18px 20px 0;
	}
	.glyph {
		position: absolute;
		left: 30px;
		top: calc(9px + 50%); /* the middle of the input, below the 18px top padding */
		transform: translateY(-50%);
		font-family: var(--font-ui);
	}
	.search input {
		padding-left: 30px;
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 22px;
		padding: 14px 20px 18px;
	}
	.kinds label {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin: 0;
	}
	.head {
		padding: 6px 14px;
		background: var(--head);
		border-top: var(--line);
		border-bottom: var(--line);
		font-family: var(--font-ui);
		font-size: var(--text-label);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.results {
		max-height: 460px;
		overflow-y: auto;
	}
	.res {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 56px;
		gap: 10px;
		align-items: center;
		width: 100%;
		min-height: 56px;
		padding: 6px 14px;
		border: 0;
		border-bottom: var(--line-dotted);
		border-radius: 0;
		background: none;
		box-shadow: none;
		color: var(--ink);
		font-weight: 400;
		text-align: left;
	}
	.res:last-child {
		border-bottom: 0;
	}
	.res:active:not(:disabled) {
		transform: none;
	}
	.res.on,
	.res.on:hover:not(:disabled) {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.text {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.title {
		font-size: 17px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sub {
		font-size: 14px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.kind {
		text-align: right;
		font-size: 15px;
	}
	/* An open question's mark: the one alarm in this window. */
	.q {
		display: inline-block;
		padding: 0 6px;
		border: var(--line-w) solid var(--alarm);
		color: var(--alarm);
		font-weight: 700;
	}
	.res.on .q {
		border-color: var(--sel-fg);
		color: var(--sel-fg);
	}
	.kinds label:has(:disabled) {
		color: var(--ash);
	}
	/* A match is the inverse of its row: ink on paper, or paper on ink. */
	mark {
		padding: 0 2px;
		background: var(--ink);
		color: var(--paper);
	}
	.res.on mark {
		background: var(--sel-fg);
		color: var(--sel-bg);
	}
	.none {
		margin: 0;
		padding: 16px 14px;
		font-family: var(--font-ui);
	}
</style>
