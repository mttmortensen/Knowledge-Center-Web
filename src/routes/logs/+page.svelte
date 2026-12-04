<script lang="ts">
	import { page } from '$app/state';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { logEntriesApi } from '$lib/api/logEntries';
	import LogTable from '$lib/components/LogTable.svelte';
	import FilterBar from '$lib/components/FilterBar.svelte';
	import { ANY, matchesQuery, matchesSelect, type FilterSelect } from '$lib/utils/tableFilter';
	import type { Domain, KnowledgeNode, LogEntry } from '$lib/types/api';
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { domainsApi } from '$lib/api/domains';
	import GroupBar from '$lib/components/GroupBar.svelte';
	import LogColumns from '$lib/components/LogColumns.svelte';
	import { Button, Desk, Loading, RowCursor, Segmented, Window, type KeyBinding, useKeys } from '$lib/wb';

	type NodeGroup = { node: KnowledgeNode; logs: LogEntry[] };

	let nodes = $state<KnowledgeNode[]>([]);
	let domains = $state<Domain[]>([]);
	let logs = $state<LogEntry[]>([]);
	let loading = $state(true);
	let error = $state('');

	let search = $state('');
	// The dashboard's Most Used Tag card links here with ?tag=<name>.
	let filters = $state<Record<string, string>>({
		node: ANY,
		tag: page.url.searchParams.get('tag') ?? ANY
	});

	const nodesById = $derived(new Map(nodes.map((node) => [node.Id, node])));

	/** Logs whose node is gone are dropped everywhere, filters included. */
	const knownLogs = $derived(logs.filter((log) => nodesById.has(log.NodeId)));

	const filterSelects = $derived.by((): FilterSelect[] => {
		const nodeIds = new Set(knownLogs.map((log) => log.NodeId));
		const tagNames = new Set(knownLogs.flatMap((log) => log.Tags.map((tag) => tag.Name)));
		return [
			{
				key: 'node',
				label: 'Knowledge node',
				allLabel: 'All knowledge nodes',
				options: [...nodeIds]
					.map((nodeId) => nodesById.get(nodeId)!)
					.sort((a, b) => a.Title.localeCompare(b.Title))
					.map((node) => ({ value: String(node.Id), label: node.Title }))
			},
			{
				key: 'tag',
				label: 'Tag',
				allLabel: 'All tags',
				options: [...tagNames]
					.sort((a, b) => a.localeCompare(b))
					.map((name) => ({ value: name, label: name }))
			}
		];
	});

	const visibleLogs = $derived(
		knownLogs.filter(
			(log) =>
				matchesQuery(
					search,
					log.Title,
					log.Content,
					log.Tags.map((tag) => tag.Name).join(' '),
					nodesById.get(log.NodeId)?.Title
				) &&
				matchesSelect(filters.node, log.NodeId) &&
				(filters.tag === ANY || log.Tags.some((tag) => tag.Name === filters.tag))
		)
	);

	// Row order within a group is the table's job — each LogTable keeps its
	// own sort, so groups sort independently.
	const groups = $derived.by((): NodeGroup[] => {
		const logsByNode = new Map<number, LogEntry[]>();
		for (const log of visibleLogs) {
			if (!logsByNode.has(log.NodeId)) logsByNode.set(log.NodeId, []);
			logsByNode.get(log.NodeId)!.push(log);
		}
		return [...logsByNode.entries()]
			.map(([nodeId, nodeLogs]) => ({ node: nodesById.get(nodeId)!, logs: nodeLogs }))
			.sort((a, b) => a.node.Title.localeCompare(b.node.Title));
	});

	async function load() {
		loading = true;
		error = '';
		try {
			const [nodesResult, logsResult] = await Promise.all([
				// Active nodes only — archived nodes' logs drop out with them.
				knowledgeNodesApi.getAll(),
				logEntriesApi.getAll()
			]);
			nodes = nodesResult;
			logs = logsResult;
			// Only the column view needs domains; a failure just leaves it to the list.
			domains = await domainsApi.getAll().catch(() => []);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load logs.';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	let collapsed = $state<Record<number, boolean>>({});

	// Two views of the same logs: the board's Finder-style columns, or the
	// filterable list grouped by node. A ?tag= link (dashboard) opens the list,
	// already filtered; ?view= keeps the choice in the address.
	type View = 'columns' | 'list';
	let view = $state<View>(
		page.url.searchParams.get('view') === 'list' || page.url.searchParams.has('tag') ? 'list' : 'columns'
	);
	let path = $state('Domains');
	function setView(next: View) {
		view = next;
		const url = new URL(page.url);
		url.searchParams.set('view', next);
		return goto(url, { replaceState: true, keepFocus: true, noScroll: true });
	}
	async function find() {
		// Wait for the list (and the address change) to land before focusing its search.
		if (view !== 'list') await setView('list');
		await tick();
		document.querySelector<HTMLInputElement>('.filter-bar input[type="search"]')?.focus();
	}

	const cursor = new RowCursor();
	let filterBar: FilterBar | undefined = $state();
	const filtering = $derived(search.trim() !== '' || Object.values(filters).some((v) => v !== ANY));
	// Shared by both views; the column view adds its arrows (see LogColumns).
	const pageKeys = $derived<KeyBinding[]>([
		{ key: 'F2', label: 'New log', run: () => goto('/logs/new') },
		{ key: 'F3', label: 'Find', run: find }
	]);
	useKeys(() => [
		...pageKeys,
		...cursor.keys('Open log'),
		{ key: 'Esc', label: 'Clear filters', run: () => filterBar?.clear(), disabled: !filtering }
	]);
</script>

<Desk>
	<div class="desk-col" style="--basis:1100px">
		<Window title="Logs">
			{#snippet status()}{loading
					? 'Loading…'
					: view === 'list'
						? `${visibleLogs.length} ${visibleLogs.length === 1 ? 'entry' : 'entries'} in ${groups.length} ${groups.length === 1 ? 'node' : 'nodes'}`
						: path}{/snippet}
			{#snippet statusEnd()}{knownLogs.length} logs in {new Set(knownLogs.map((l) => l.NodeId)).size} nodes{/snippet}
			<div class="toolbar">
				<div class="path" aria-live="polite">
					{view === 'columns' ? path : filtering ? `Filtered · ${visibleLogs.length} entries` : 'All logs, by node'}
				</div>
				<Segmented
					label="View"
					options={[
						{ value: 'columns', label: 'Columns' },
						{ value: 'list', label: 'List' }
					]}
					value={view}
					onchange={(v) => setView(v as View)}
				/>
				<Button onclick={find}>Find…</Button>
				<Button variant="default" href="/logs/new">New log</Button>
			</div>

			{#if error}<p class="problem inset">{error}</p>{/if}

			{#if loading}
				<Loading label="Loading logs…" />
			{:else if knownLogs.length === 0}
				<p class="empty">No log entries yet.</p>
			{:else if view === 'columns'}
				<LogColumns {domains} {nodes} logs={knownLogs} keys={pageKeys} bind:path />
			{:else}
				<div class="list-filters">
					<FilterBar
						bind:this={filterBar}
						bind:search
						bind:values={filters}
						selects={filterSelects}
						placeholder="Search title, content, or tag…"
						searchLabel="Search log entries"
						shown={visibleLogs.length}
						total={knownLogs.length}
						itemLabel="entries"
					/>
				</div>
				<div class="groups" {@attach cursor.attach}>
					{#each groups as group (group.node.Id)}
						<section>
							<GroupBar
								title={group.node.Title}
								href="/nodes/{group.node.Id}"
								count={group.logs.length}
								bind:collapsed={collapsed[group.node.Id]}
							/>
							{#if !collapsed[group.node.Id]}<LogTable logs={group.logs} />{/if}
						</section>
					{:else}
						<p class="empty">No log entries match these filters.</p>
					{/each}
				</div>
			{/if}
		</Window>
	</div>
</Desk>

<style>
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
		padding: 10px 14px;
		border-bottom: var(--line);
	}
	.path {
		flex: 1 1 280px;
		min-width: 0;
		padding: 4px 12px;
		border: var(--line);
		background: var(--field);
		font-family: var(--font-ui);
		font-size: 17px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.inset {
		margin: 12px 14px 0;
	}
	.list-filters {
		padding-top: 12px;
	}
	.groups {
		border-top: var(--line);
	}
</style>
