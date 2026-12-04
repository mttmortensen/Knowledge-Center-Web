<!--
	The Logs browser's column view (board "Logs"): Domains ▸ Knowledge Nodes ▸ Logs
	▸ Preview, like a Finder window. Picking in one column fills the next. The
	column you're in shows its pick inverted; the columns to its left keep theirs
	on the dim colour so you can see the path.

	Keys: ←→ move between columns, ↑↓ move in one, ⏎ opens the log. The page's own
	keys come in through `keys`: this component's scope replaces the page's while
	the column view is on, so it has to carry them.
-->
<script lang="ts">
	import TiptapEditor from './TiptapEditor.svelte';
	import { comicTitle } from '$lib/utils/comicTitle';
	import type { Domain, KnowledgeNode, LogEntry } from '$lib/types/api';
	import { Button, Pill, useKeys, type KeyBinding } from '$lib/wb';
	import { goto } from '$app/navigation';

	let {
		domains,
		nodes,
		logs,
		keys = [],
		path = $bindable('')
	}: {
		domains: Domain[];
		nodes: KnowledgeNode[];
		logs: LogEntry[];
		keys?: KeyBinding[];
		/** "Domains ▸ Databases ▸ Fundamentals", for the toolbar's path field. */
		path?: string;
	} = $props();

	const newestFirst = (a: LogEntry, b: LogEntry) => new Date(b.EntryDate).getTime() - new Date(a.EntryDate).getTime();
	const logCount = $derived(
		logs.reduce((m, l) => m.set(l.NodeId, (m.get(l.NodeId) ?? 0) + 1), new Map<number, number>())
	);

	// Only domains and nodes that lead to at least one log.
	const domainList = $derived(
		domains
			.filter((d) => nodes.some((n) => n.DomainId === d.DomainId && logCount.has(n.Id)))
			.sort((a, b) => a.DomainName.localeCompare(b.DomainName))
	);

	let domainId = $state<number | null>(null);
	let nodeId = $state<number | null>(null);
	let logId = $state<number | null>(null);
	/** 0 domains, 1 nodes, 2 logs. */
	let column = $state(0);

	const nodeList = $derived(
		nodes
			.filter((n) => n.DomainId === domainId && logCount.has(n.Id))
			.sort((a, b) => a.Title.localeCompare(b.Title))
	);
	const logList = $derived(logs.filter((l) => l.NodeId === nodeId).sort(newestFirst));
	const domain = $derived(domainList.find((d) => d.DomainId === domainId) ?? null);
	const node = $derived(nodeList.find((n) => n.Id === nodeId) ?? null);
	const log = $derived(logList.find((l) => l.LogId === logId) ?? null);

	// Start on the first domain; keep each column's pick valid as the lists change.
	$effect(() => {
		if (!domainList.some((d) => d.DomainId === domainId)) domainId = domainList[0]?.DomainId ?? null;
	});
	$effect(() => {
		if (!nodeList.some((n) => n.Id === nodeId)) nodeId = nodeList[0]?.Id ?? null;
	});
	$effect(() => {
		if (!logList.some((l) => l.LogId === logId)) logId = logList[0]?.LogId ?? null;
	});

	$effect(() => {
		path = ['Domains', domain?.DomainName, node?.Title].filter(Boolean).join(' ▸ ');
	});

	const label = (l: LogEntry) => l.Title || comicTitle(l.LogId);
	const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'numeric', day: 'numeric' });

	function step(by: 1 | -1) {
		if (column === 0) {
			const i = domainList.findIndex((d) => d.DomainId === domainId);
			domainId = domainList[Math.min(domainList.length - 1, Math.max(0, i + by))]?.DomainId ?? null;
		} else if (column === 1) {
			const i = nodeList.findIndex((n) => n.Id === nodeId);
			nodeId = nodeList[Math.min(nodeList.length - 1, Math.max(0, i + by))]?.Id ?? null;
		} else {
			const i = logList.findIndex((l) => l.LogId === logId);
			logId = logList[Math.min(logList.length - 1, Math.max(0, i + by))]?.LogId ?? null;
		}
		document.getElementById(`col-${column}-on`)?.scrollIntoView({ block: 'nearest' });
	}

	const open = () => log && goto(`/logs/${log.LogId}`);

	useKeys(() => [
		...keys,
		{ key: 'ArrowLeft', display: '←→', label: 'Columns', run: () => (column = Math.max(0, column - 1)) },
		{ key: 'ArrowRight', run: () => (column = Math.min(2, column + 1)) },
		{ key: 'ArrowDown', display: '↑↓', label: 'Items', run: () => step(1) },
		{ key: 'ArrowUp', run: () => step(-1) },
		{ key: 'Enter', label: 'Open', run: open, disabled: column !== 2 || !log, overControls: true }
	]);
</script>

<div class="columns">
	<div class="col" style="--w:240px">
		<div class="ch">Domains</div>
		<div class="items" role="listbox" aria-label="Domains">
			{#each domainList as d (d.DomainId)}
				{@const on = d.DomainId === domainId}
				<button
					type="button"
					role="option"
					aria-selected={on}
					id={on ? 'col-0-on' : undefined}
					class="it"
					class:on={on && column === 0}
					class:dim={on && column !== 0}
					onclick={() => {
						domainId = d.DomainId;
						column = 0;
					}}><span class="name">{d.DomainName}</span><span class="ar">▸</span></button
				>
			{:else}
				<p class="none">No logs yet.</p>
			{/each}
		</div>
	</div>

	<div class="col" style="--w:280px">
		<div class="ch">Nodes in {domain?.DomainName ?? '…'}</div>
		<div class="items" role="listbox" aria-label="Knowledge nodes">
			{#each nodeList as n (n.Id)}
				{@const on = n.Id === nodeId}
				<button
					type="button"
					role="option"
					aria-selected={on}
					id={on ? 'col-1-on' : undefined}
					class="it"
					class:on={on && column === 1}
					class:dim={on && column !== 1}
					onclick={() => {
						nodeId = n.Id;
						column = 1;
					}}><span class="name">{n.Title}</span><span class="n">{logCount.get(n.Id)}</span><span class="ar">▸</span></button
				>
			{/each}
		</div>
	</div>

	<div class="col" style="--w:320px">
		<div class="ch">Logs · {logList.length}</div>
		<div class="items" role="listbox" aria-label="Logs">
			{#each logList as l (l.LogId)}
				{@const on = l.LogId === logId}
				<button
					type="button"
					role="option"
					aria-selected={on}
					id={on ? 'col-2-on' : undefined}
					class="it"
					class:on={on && column === 2}
					class:dim={on && column !== 2}
					onclick={() => {
						logId = l.LogId;
						column = 2;
					}}
					ondblclick={open}
					><span class="date">{shortDate(l.EntryDate)}</span><span class="name" class:untitled={!l.Title}>{label(l)}</span></button
				>
			{/each}
		</div>
	</div>

	<div class="col preview">
		<div class="ch">Preview</div>
		{#if log}
			<article>
				<h2>{label(log)}</h2>
				<p class="sub">
					{new Date(log.EntryDate).toLocaleDateString(undefined, { dateStyle: 'medium' })} · Log {logList.length -
						logList.indexOf(log)} of {logList.length}
				</p>
				{#if log.Tags.length}
					<p class="tags">{#each log.Tags as t (t.TagId)}<Pill size="sm">{t.Name}</Pill>{/each}</p>
				{/if}
				<div class="body">
					{#key log.LogId}<TiptapEditor value={log.Content} editable={false} />{/key}
				</div>
				<div class="buttons">
					<Button variant="default" href="/logs/{log.LogId}">Open</Button>
					<Button href="/nodes/{log.NodeId}">Go to node</Button>
				</div>
			</article>
		{:else}
			<p class="none">Pick a log.</p>
		{/if}
	</div>
</div>

<style>
	.columns {
		display: flex;
		flex-wrap: wrap;
		min-height: 520px;
	}
	.col {
		flex: 1 1 var(--w, 260px);
		max-width: var(--w, none);
		min-width: 0;
		display: flex;
		flex-direction: column;
		border-right: var(--line);
	}
	.col.preview {
		flex: 2 1 360px;
		max-width: none;
		border-right: 0;
	}
	.ch {
		padding: 5px 14px;
		background: var(--head);
		border-bottom: var(--line);
		font-family: var(--font-ui);
		font-size: var(--text-label);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.items {
		flex: 1;
		overflow-y: auto;
		max-height: 620px;
	}
	.it {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: var(--row-h);
		padding: 4px 14px;
		border: 0;
		border-bottom: var(--line-dotted);
		border-radius: 0;
		background: none;
		box-shadow: none;
		color: var(--ink);
		font-size: var(--text-ui);
		font-weight: 400;
		text-align: left;
	}
	.it:hover:not(:disabled) {
		background: var(--head);
		color: var(--ink);
	}
	.it:active:not(:disabled) {
		transform: none;
	}
	.it.dim,
	.it.dim:hover:not(:disabled) {
		background: var(--dim);
	}
	.it.on,
	.it.on:hover:not(:disabled) {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.name {
		flex: 1;
		min-width: 0;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.name.untitled {
		font-family: var(--font-read);
		font-size: 13px;
	}
	.date {
		width: 48px;
		flex: none;
		font-size: 15px;
		font-variant-numeric: tabular-nums;
	}
	.n {
		font-size: 15px;
	}
	.none {
		margin: 0;
		padding: 16px 14px;
		font-family: var(--font-ui);
	}
	article {
		padding: 20px 24px;
		display: flex;
		flex-direction: column;
		gap: 12px;
		min-width: 0;
	}
	article h2 {
		margin: 0;
		font-size: 26px;
		font-weight: 700;
	}
	.sub {
		margin: 0;
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.tags {
		margin: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.body {
		max-height: 420px;
		overflow: auto;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		padding-top: 12px;
		border-top: var(--line-dotted);
	}
	@media (max-width: 760px) {
		.col {
			flex-basis: 100%;
			max-width: none;
			border-right: 0;
			border-bottom: var(--line);
		}
		.items {
			max-height: 240px;
		}
	}
</style>
