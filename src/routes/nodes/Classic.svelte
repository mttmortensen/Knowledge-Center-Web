<script lang="ts">
	import { page } from '$app/state';
	import { domainsApi } from '$lib/api/domains';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { logEntriesApi } from '$lib/api/logEntries';
	import { actionsApi } from '$lib/api/actions';
	import { learnApi } from '$lib/api/learn';
	import { trackingApi } from '$lib/api/tracking';
	import { focusTotalsByNode } from '$lib/tracking/format';
	import type { Domain, KnowledgeNode } from '$lib/types/api';
	import KnowledgeNodeTable, { type TickTotals } from '$lib/classic/components/KnowledgeNodeTable.svelte';
	import FilterBar from '$lib/classic/components/FilterBar.svelte';
	import BulkBar, { runBulk } from '$lib/classic/components/BulkBar.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import {
		ANY,
		ARCHIVED,
		displayStatus,
		matchesQuery,
		matchesSelect,
		matchesStatus,
		optionsFrom,
		type FilterSelect
	} from '$lib/utils/tableFilter';
	import { onMount } from 'svelte';

	// /nodes?archived=1 (the dashboard's Archived Knowledge Nodes card) opens on
	// the archived nodes.
	const showArchived = $derived(page.url.searchParams.get('archived') === '1');

	let domains = $state<Domain[]>([]);
	let nodes = $state<KnowledgeNode[]>([]);
	let logCounts = $state<Map<number, number>>(new Map());
	let actionCounts = $state<Map<number, number>>(new Map());
	let learnCounts = $state<Map<number, number>>(new Map());
	let tickTotals = $state<TickTotals>(new Map());
	let loading = $state(true);
	let error = $state('');

	function countBy<T>(items: T[], keyOf: (item: T) => number): Map<number, number> {
		const counts = new Map<number, number>();
		for (const item of items) {
			const key = keyOf(item);
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
		return counts;
	}

	let showCreate = $state(false);
	let nodeDomainId = $state<number | ''>('');
	let nodeTitle = $state('');
	let nodeType = $state('Concept');
	let nodeDescription = $state('');
	let nodeConfidence = $state(3);
	let nodeStatus = $state('Exploring');
	let creatingNode = $state(false);

	let search = $state('');
	let filters = $state<Record<string, string>>({ domain: ANY, type: ANY, status: ANY });
	$effect(() => {
		filters.status = showArchived ? ARCHIVED : ANY;
	});

	// New nodes can only go into an active domain.
	const activeDomains = $derived(domains.filter((domain) => !domain.IsArchived));

	const filterSelects = $derived<FilterSelect[]>([
		{
			key: 'domain',
			label: 'Domain',
			allLabel: 'All domains',
			options: domains
				.filter((domain) => nodePool.some((node) => node.DomainId === domain.DomainId))
				.sort((a, b) => a.DomainName.localeCompare(b.DomainName))
				.map((domain) => ({ value: String(domain.DomainId), label: domain.DomainName }))
		},
		{
			key: 'type',
			label: 'Type',
			allLabel: 'All types',
			options: optionsFrom(nodes, (node) => node.NodeType)
		},
		{
			key: 'status',
			label: 'Status',
			allLabel: 'All statuses',
			// "All statuses" leaves archived nodes out; they only show under "Archived".
			options: optionsFrom(nodes, (node) => displayStatus(node, node.Status))
		}
	]);

	// What "x of y" counts against: archived nodes only count while they're the ones shown.
	const nodePool = $derived(nodes.filter((node) => node.IsArchived === (filters.status === ARCHIVED)));

	const visibleNodes = $derived(
		nodes.filter(
			(node) =>
				matchesQuery(search, node.Title, node.Description) &&
				matchesSelect(filters.domain, node.DomainId) &&
				matchesSelect(filters.type, node.NodeType) &&
				matchesStatus(filters.status, node, node.Status)
		)
	);

	// Bulk edits only touch what the filters show, so a hidden row is never changed by surprise.
	const selected = new SvelteSet<number>();
	const selectedShown = $derived(visibleNodes.filter((n) => selected.has(n.Id)));
	let bulkBusy = $state(false);
	let bulkNotice = $state('');
	let bulkStatus = $state('');

	async function bulk(verb: string, targets: KnowledgeNode[], run: (id: number) => Promise<unknown>) {
		if (targets.length === 0) return;
		bulkBusy = true;
		bulkNotice = '';
		error = '';
		const { done, failed } = await runBulk(targets.map((n) => n.Id), run);
		for (const id of done) selected.delete(id);
		bulkNotice = `${verb} ${done.length} ${done.length === 1 ? 'node' : 'nodes'}.`;
		if (failed.length) error = `${failed.length} couldn't be ${verb.toLowerCase()}: ${failed[0].reason}`;
		await load(false);
		bulkBusy = false;
	}

	function setStatusSelected() {
		const status = bulkStatus;
		bulkStatus = '';
		if (!status) return;
		bulk(`Marked ${status}:`, selectedShown.filter((n) => n.Status !== status), (id) =>
			knowledgeNodesApi.update(id, { Status: status })
		);
	}
	const archiveSelected = () =>
		bulk('Archived', selectedShown.filter((n) => !n.IsArchived), (id) => knowledgeNodesApi.archive(id));
	const unarchiveSelected = () =>
		bulk('Unarchived', selectedShown.filter((n) => n.IsArchived), (id) => knowledgeNodesApi.unarchive(id));
	function deleteSelected() {
		const n = selectedShown.length;
		if (
			!confirm(
				`Permanently delete ${n} ${n === 1 ? 'knowledge node' : 'knowledge nodes'} and all their log entries and actions? This cannot be undone.`
			)
		)
			return;
		bulk('Deleted', selectedShown, (id) => knowledgeNodesApi.delete(id));
	}

	async function load(showSpinner = true) {
		loading = showSpinner;
		error = '';
		try {
			const [domainsResult, nodesResult, logs, openActions, completedActions, learnSessions, timers] = await Promise.all([
				// Archived nodes can sit in active or archived domains, so group by all of them.
				domainsApi.getAll(true),
				knowledgeNodesApi.getAll(true),
				logEntriesApi.getAll(),
				actionsApi.getAllOpen(),
				actionsApi.getAllCompleted(),
				// A Learn failure shouldn't blank the table; the column just reads 0.
				learnApi.getSessions().catch(() => []),
				// Same for Tracking: the column just reads 0.
				trackingApi.getSessions({ status: 'Completed', limit: 500 }).catch(() => [])
			]);
			domains = domainsResult;
			nodes = nodesResult;
			logCounts = countBy(logs, (log) => log.NodeId);
			actionCounts = countBy([...openActions, ...completedActions], (action) => action.KnowledgeNodeId);
			learnCounts = countBy(
				learnSessions.filter((s) => s.NodeId !== null),
				(s) => s.NodeId as number
			);
			tickTotals = focusTotalsByNode(timers);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load knowledge nodes.';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function createNode(event: SubmitEvent) {
		event.preventDefault();
		if (!nodeDomainId) {
			error = 'Please select a domain.';
			return;
		}
		creatingNode = true;
		error = '';
		try {
			await knowledgeNodesApi.create({
				Title: nodeTitle,
				DomainId: nodeDomainId,
				NodeType: nodeType,
				Description: nodeDescription,
				ConfidenceLevel: nodeConfidence,
				Status: nodeStatus
			});
			nodeDomainId = '';
			nodeTitle = '';
			nodeDescription = '';
			nodeConfidence = 3;
			showCreate = false;
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create knowledge node.';
		} finally {
			creatingNode = false;
		}
	}

	// Row order within a group is the table's job — each KnowledgeNodeTable keeps
	// its own sort, so groups sort independently.
	let groups = $derived(
		domains
			.map((domain) => ({
				domain,
				nodes: visibleNodes.filter((node) => node.DomainId === domain.DomainId)
			}))
			.filter((group) => group.nodes.length > 0)
			.sort((a, b) => a.domain.DomainName.localeCompare(b.domain.DomainName))
	);

	let collapsed = $state<Record<number, boolean>>({});
	function toggleGroup(domainId: number) {
		collapsed[domainId] = !collapsed[domainId];
	}
</script>

<div class="container">
	<div class="row-between">
		<h1>Knowledge Nodes</h1>
		<button class="primary" onclick={() => (showCreate = !showCreate)}>
			{showCreate ? 'Cancel' : 'New node'}
		</button>
	</div>

	{#if error}
		<div class="error-banner">{error}</div>
	{/if}

	{#if showCreate}
		<form class="card" onsubmit={createNode}>
			<div class="field">
				<label for="node-domain">Domain</label>
				<select id="node-domain" bind:value={nodeDomainId} required>
					<option value="" disabled>Select a domain…</option>
					{#each activeDomains as domain (domain.DomainId)}
						<option value={domain.DomainId}>{domain.DomainName}</option>
					{/each}
				</select>
			</div>
			<div class="field">
				<label for="node-title">Title</label>
				<input id="node-title" type="text" bind:value={nodeTitle} required />
			</div>
			<div class="field">
				<label for="node-type">Type</label>
				<select id="node-type" bind:value={nodeType}>
					<option>Concept</option>
					<option>Project</option>
				</select>
			</div>
			<div class="field">
				<label for="node-description">Description</label>
				<textarea id="node-description" rows="2" bind:value={nodeDescription}></textarea>
			</div>
			<div class="field">
				<label for="node-confidence">Confidence (1-5)</label>
				<input
					id="node-confidence"
					type="number"
					min="1"
					max="5"
					bind:value={nodeConfidence}
				/>
			</div>
			<div class="field">
				<label for="node-status">Status</label>
				<select id="node-status" bind:value={nodeStatus}>
					<option>Exploring</option>
					<option>Learning</option>
					<option>Mastered</option>
				</select>
			</div>
			<button type="submit" class="primary" disabled={creatingNode}>
				{creatingNode ? 'Creating…' : 'Create node'}
			</button>
		</form>
	{/if}

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if nodes.length === 0}
		<div class="empty-state">No knowledge nodes yet.</div>
	{:else}
		<FilterBar
			bind:search
			bind:values={filters}
			selects={filterSelects}
			placeholder="Search title or description…"
			searchLabel="Search knowledge nodes"
			shown={visibleNodes.length}
			total={nodePool.length}
			itemLabel="nodes"
		/>
		{#if bulkNotice}
			<p class="muted bulk-notice">{bulkNotice}</p>
		{/if}
		<BulkBar
			count={selectedShown.length}
			shown={visibleNodes.length}
			itemLabel="knowledge nodes"
			busy={bulkBusy}
			onselectall={() => visibleNodes.forEach((n) => selected.add(n.Id))}
			onclear={() => selected.clear()}
		>
			<select aria-label="Set status" bind:value={bulkStatus} onchange={setStatusSelected} disabled={bulkBusy}>
				<option value="">Set status…</option>
				<option>Exploring</option>
				<option>Learning</option>
				<option>Mastered</option>
			</select>
			{#if selectedShown.some((n) => !n.IsArchived)}
				<button type="button" onclick={archiveSelected} disabled={bulkBusy}>Archive</button>
			{/if}
			{#if selectedShown.some((n) => n.IsArchived)}
				<button type="button" onclick={unarchiveSelected} disabled={bulkBusy}>Unarchive</button>
			{/if}
			<button type="button" class="danger" onclick={deleteSelected} disabled={bulkBusy}>Delete</button>
		</BulkBar>
		{#if groups.length === 0}
			<div class="empty-state">No knowledge nodes match these filters.</div>
		{:else}
			{#each groups as group (group.domain.DomainId)}
				<section class="group">
					<div class="group-header-row">
						<button
							type="button"
							class="chevron-btn"
							onclick={() => toggleGroup(group.domain.DomainId)}
							aria-expanded={!collapsed[group.domain.DomainId]}
							aria-label={collapsed[group.domain.DomainId] ? 'Expand section' : 'Collapse section'}
						>
							<span class="chevron" class:collapsed={collapsed[group.domain.DomainId]}>▾</span>
						</button>
						<h2 class="group-header">
							<a href="/domains/{group.domain.DomainId}">{group.domain.DomainName}</a>
						</h2>
						<span class="group-count muted">{group.nodes.length}</span>
					</div>
					{#if !collapsed[group.domain.DomainId]}
						<KnowledgeNodeTable nodes={group.nodes} {logCounts} {actionCounts} {learnCounts} {tickTotals} {selected} />
					{/if}
				</section>
			{/each}
		{/if}
	{/if}
</div>

<style>
	.group {
		margin-bottom: 2rem;
	}
	.bulk-notice {
		margin: 0 0 0.5rem;
		font-size: 0.85rem;
	}
	.group-header-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin-bottom: 0.75rem;
		padding-bottom: 0.4rem;
		border-bottom: 1px solid var(--border);
	}
	.group-header {
		margin: 0;
	}
	.group-header a {
		color: var(--text);
	}
	.group-count {
		margin-left: auto;
		font-size: 0.85rem;
	}
	.chevron-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		background: none;
		border: none;
		padding: 0.2rem;
		margin: -0.2rem;
		cursor: pointer;
		line-height: 1;
	}
	.chevron {
		display: inline-block;
		color: var(--text-muted);
		transition: transform 0.15s ease;
	}
	.chevron.collapsed {
		transform: rotate(-90deg);
	}
</style>
