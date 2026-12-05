<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { domainsApi } from '$lib/api/domains';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { logEntriesApi } from '$lib/api/logEntries';
	import { actionsApi } from '$lib/api/actions';
	import { learnApi } from '$lib/api/learn';
	import { trackingApi } from '$lib/api/tracking';
	import { focusTotalsByNode } from '$lib/tracking/format';
	import type { DomainWithKNs, LearnSession } from '$lib/types/api';
	import { auth } from '$lib/stores/auth.svelte';
	import { DemoForbiddenError } from '$lib/api/client';
	import KnowledgeNodeTable, { type TickTotals } from '$lib/classic/components/KnowledgeNodeTable.svelte';
	import BulkBar, { runBulk } from '$lib/classic/components/BulkBar.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import MetaPanel, { type MetaRow } from '$lib/classic/components/MetaPanel.svelte';
	import RolePill from '$lib/classic/components/seasons/RolePill.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';

	const domainId = $derived(Number(page.params.id));

	let domain = $state<DomainWithKNs | null>(null);
	let logCounts = $state<Map<number, number>>(new Map());
	let actionCounts = $state<Map<number, number>>(new Map());
	let learnCounts = $state<Map<number, number>>(new Map());
	let tickTotals = $state<TickTotals>(new Map());
	let logTotal = $state(0);
	let domainLearnSessions = $state<LearnSession[]>([]);
	let openActionTotal = $state(0);
	let completedActionTotal = $state(0);
	let loading = $state(true);
	let error = $state('');

	const metaRows: MetaRow[] = $derived.by(() => {
		if (!domain) return [];
		const nodes = domain.KnowledgeNodes ?? [];
		const concepts = nodes.filter((n) => n.NodeType === 'Concept').length;
		const projects = nodes.filter((n) => n.NodeType === 'Project').length;
		return [
			{ label: 'Status', value: domain.DomainStatus, pill: 'default' },
			{ label: 'Knowledge nodes', value: `${nodes.length}` },
			{ label: 'Concepts', value: `${concepts} of ${nodes.length}` },
			{ label: 'Created', value: new Date(domain.CreatedAt).toLocaleString() },
			{ label: 'Projects', value: `${projects} of ${nodes.length}` },
			{ label: 'Last used', value: new Date(domain.LastUsed).toLocaleString() },
			{ label: 'Log entries', value: `${logTotal}` },
			{ label: 'Last updated', value: new Date(domain.LastUpdated).toLocaleString() },
			{
				label: 'Actions',
				value: `${openActionTotal} open · ${completedActionTotal} closed`
			},
			{ label: 'Domain ID', value: `#${domain.DomainId}` },
			{ label: 'Learn', value: learnSummary(domainLearnSessions) }
		];
	});

	/** "2 sessions · 1 open question" for the Learn meta row. */
	function learnSummary(sessions: LearnSession[]): string {
		const open = sessions.reduce((sum, s) => sum + s.OpenQuestionCount, 0);
		return `${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'} · ${open} open ${open === 1 ? 'question' : 'questions'}`;
	}

	function countBy<T>(items: T[], keyOf: (item: T) => number): Map<number, number> {
		const counts = new Map<number, number>();
		for (const item of items) {
			const key = keyOf(item);
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
		return counts;
	}

	let editing = $state(false);
	let editName = $state('');
	let editDescription = $state('');
	let editStatus = $state('');
	let saving = $state(false);

	let showCreateNode = $state(false);
	let nodeTitle = $state('');
	let nodeType = $state('Concept');
	let nodeDescription = $state('');
	let nodeConfidence = $state(3);
	let nodeStatus = $state('Exploring');
	let creatingNode = $state(false);

	// Checked nodes in this domain's table.
	const selected = new SvelteSet<number>();
	const selectedNodes = $derived((domain?.KnowledgeNodes ?? []).filter((n) => selected.has(n.Id)));
	let bulkBusy = $state(false);
	let bulkNotice = $state('');
	let bulkStatus = $state('');

	async function bulk(verb: string, targets: { Id: number }[], run: (id: number) => Promise<unknown>) {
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
		bulk(`Marked ${status}:`, selectedNodes.filter((n) => n.Status !== status), (id) =>
			knowledgeNodesApi.update(id, { Status: status })
		);
	}
	const archiveSelected = () =>
		bulk('Archived', selectedNodes.filter((n) => !n.IsArchived), (id) => knowledgeNodesApi.archive(id));
	const unarchiveSelected = () =>
		bulk('Unarchived', selectedNodes.filter((n) => n.IsArchived), (id) => knowledgeNodesApi.unarchive(id));
	function deleteSelected() {
		const n = selectedNodes.length;
		if (
			!confirm(
				`Permanently delete ${n} ${n === 1 ? 'knowledge node' : 'knowledge nodes'} and all their log entries and actions? This cannot be undone.`
			)
		)
			return;
		bulk('Deleted', selectedNodes, (id) => knowledgeNodesApi.delete(id));
	}

	async function load(showSpinner = true) {
		loading = showSpinner;
		error = '';
		try {
			const [domainResult, logs, openActions, completedActions, learnSessions, timers] = await Promise.all([
				domainsApi.getById(domainId),
				logEntriesApi.getAll(),
				actionsApi.getAllOpen(),
				actionsApi.getAllCompleted(),
				// A Learn failure shouldn't blank the table; the column just reads 0.
				learnApi.getSessions().catch(() => []),
				// Same for Tracking: the column just reads 0.
				trackingApi.getSessions({ status: 'Completed', limit: 500 }).catch(() => [])
			]);
			domain = domainResult;
			// Demo mode's GET-by-id returns a bare Domain (no KnowledgeNodes array),
			// unlike the real API's DomainWithKNsDto — default it so the list below
			// doesn't blow up on undefined.
			domain.KnowledgeNodes ??= [];
			// An active domain lists only its active nodes; an archived one lists the
			// nodes archived along with it.
			if (!domain.IsArchived) {
				domain.KnowledgeNodes = domain.KnowledgeNodes.filter((node) => !node.IsArchived);
			}
			logCounts = countBy(logs, (log) => log.NodeId);
			actionCounts = countBy([...openActions, ...completedActions], (action) => action.KnowledgeNodeId);
			learnCounts = countBy(
				learnSessions.filter((s) => s.NodeId !== null),
				(s) => s.NodeId as number
			);
			tickTotals = focusTotalsByNode(timers);

			const nodeIds = new Set(domain.KnowledgeNodes.map((node) => node.Id));
			logTotal = logs.filter((log) => nodeIds.has(log.NodeId)).length;
			domainLearnSessions = learnSessions.filter((s) => s.NodeId !== null && nodeIds.has(s.NodeId));
			openActionTotal = openActions.filter((a) => nodeIds.has(a.KnowledgeNodeId)).length;
			completedActionTotal = completedActions.filter((a) => nodeIds.has(a.KnowledgeNodeId)).length;

			editName = domain.DomainName;
			editDescription = domain.DomainDescription;
			editStatus = domain.DomainStatus;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load domain.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		load();
		currentSeason.ensure().catch(() => {});
	});

	const seasonRole = $derived(domain && !domain.IsArchived ? currentSeason.roleOf(domain.DomainId) : null);

	async function saveEdit(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		error = '';
		try {
			await domainsApi.update(domainId, {
				DomainName: editName,
				DomainDescription: editDescription,
				DomainStatus: editStatus
			});
			editing = false;
			await load();
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to update domain.';
		} finally {
			saving = false;
		}
	}

	let archiving = $state(false);

	async function setArchived(archived: boolean) {
		const prompt = archived
			? 'Archive this domain? Its knowledge nodes are archived with it.'
			: 'Unarchive this domain? Its knowledge nodes are restored with it.';
		if (!confirm(prompt)) return;
		archiving = true;
		error = '';
		try {
			await (archived ? domainsApi.archive(domainId) : domainsApi.unarchive(domainId));
			await load();
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: `Failed to ${archived ? 'archive' : 'unarchive'} domain.`;
		} finally {
			archiving = false;
		}
	}

	async function deleteDomain() {
		const nodeCount = domain?.KnowledgeNodes.length ?? 0;
		if (
			!confirm(
				`Permanently delete "${domain?.DomainName}" along with its ${nodeCount} ` +
					`knowledge ${nodeCount === 1 ? 'node' : 'nodes'} and all their log entries and actions? ` +
					'This cannot be undone.'
			)
		)
			return;
		try {
			await domainsApi.delete(domainId);
			goto('/domains?archived=1');
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to delete domain.';
		}
	}

	async function createNode(event: SubmitEvent) {
		event.preventDefault();
		creatingNode = true;
		error = '';
		try {
			await knowledgeNodesApi.create({
				Title: nodeTitle,
				DomainId: domainId,
				NodeType: nodeType,
				Description: nodeDescription,
				ConfidenceLevel: nodeConfidence,
				Status: nodeStatus
			});
			nodeTitle = '';
			nodeDescription = '';
			nodeConfidence = 3;
			showCreateNode = false;
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create knowledge node.';
		} finally {
			creatingNode = false;
		}
	}
</script>

<div class="container">
	<div class="breadcrumb">
		{#if domain?.IsArchived}
			<a href="/domains?archived=1">Archived Domains</a>
		{:else}
			<a href="/domains">Domains</a>
		{/if}
		/ {domain?.DomainName ?? '…'}
	</div>

	{#if error}
		<div class="error-banner">{error}</div>
	{/if}

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if domain}
		<div class="card">
			{#if editing}
				<form onsubmit={saveEdit}>
					<div class="field">
						<label for="edit-name">Name</label>
						<input id="edit-name" type="text" bind:value={editName} required />
					</div>
					<div class="field">
						<label for="edit-description">Description</label>
						<textarea id="edit-description" rows="2" bind:value={editDescription}></textarea>
					</div>
					<div class="field">
						<label for="edit-status">Status</label>
						<select id="edit-status" bind:value={editStatus}>
							<option>Active</option>
							<option>Inactive</option>
						</select>
					</div>
					<div class="row">
						<button type="submit" class="primary" disabled={saving}>
							{saving ? 'Saving…' : 'Save'}
						</button>
						<button type="button" onclick={() => (editing = false)}>Cancel</button>
					</div>
				</form>
			{:else}
				<div class="row-between">
					<h1>{domain.DomainName}</h1>
					<div class="row">
						{#if seasonRole && currentSeason.season}
							<a href="/seasons/{currentSeason.season.SeasonId}" title={currentSeason.season.Name}>
								<RolePill role={seasonRole} label="{seasonRole} this season" />
							</a>
						{/if}
						{#if domain.IsArchived}
							<span class="tag-pill archived">Archived</span>
						{/if}
						<span class="tag-pill">{domain.DomainStatus}</span>
					</div>
				</div>
				{#if domain.IsArchived && domain.ArchivedAt}
					<p class="muted">Archived {new Date(domain.ArchivedAt).toLocaleString()}</p>
				{/if}

				<h2 class="section-heading">Details</h2>
				<MetaPanel rows={metaRows} columns={2} />

				<h2 class="section-heading">Description</h2>
				<p class="domain-description">{domain.DomainDescription || 'No description yet.'}</p>

				<div class="row">
					<button onclick={() => (editing = true)} disabled={auth.isDemo}>Edit</button>
					{#if domain.IsArchived}
						<button onclick={() => setArchived(false)} disabled={auth.isDemo || archiving}>
							Unarchive
						</button>
						<button class="danger" onclick={deleteDomain} disabled={auth.isDemo}>Delete</button>
					{:else}
						<button onclick={() => setArchived(true)} disabled={auth.isDemo || archiving}>
							Archive
						</button>
					{/if}
				</div>
				{#if auth.isDemo}
					<p class="muted">Editing, archiving and deleting are disabled in demo mode.</p>
				{/if}
			{/if}
		</div>

		<div class="row-between">
			<h2>Knowledge Nodes</h2>
			<button class="primary" onclick={() => (showCreateNode = !showCreateNode)}>
				{showCreateNode ? 'Cancel' : 'New node'}
			</button>
		</div>

		{#if showCreateNode}
			<form class="card" onsubmit={createNode}>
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

		{#if domain.KnowledgeNodes.length === 0}
			<div class="empty-state">No knowledge nodes in this domain.</div>
		{:else}
			{#if bulkNotice}
				<p class="muted bulk-notice">{bulkNotice}</p>
			{/if}
			<BulkBar
				count={selectedNodes.length}
				shown={domain.KnowledgeNodes.length}
				itemLabel="knowledge nodes"
				busy={bulkBusy}
				onselectall={() => domain?.KnowledgeNodes.forEach((n) => selected.add(n.Id))}
				onclear={() => selected.clear()}
			>
				<select aria-label="Set status" bind:value={bulkStatus} onchange={setStatusSelected} disabled={bulkBusy}>
					<option value="">Set status…</option>
					<option>Exploring</option>
					<option>Learning</option>
					<option>Mastered</option>
				</select>
				{#if selectedNodes.some((n) => !n.IsArchived)}
					<button type="button" onclick={archiveSelected} disabled={bulkBusy}>Archive</button>
				{/if}
				{#if selectedNodes.some((n) => n.IsArchived)}
					<button type="button" onclick={unarchiveSelected} disabled={bulkBusy}>Unarchive</button>
				{/if}
				<button type="button" class="danger" onclick={deleteSelected} disabled={bulkBusy}>Delete</button>
			</BulkBar>
			<KnowledgeNodeTable
				nodes={domain.KnowledgeNodes}
				{logCounts}
				{actionCounts}
				{learnCounts}
				{tickTotals}
				{selected}
			/>
		{/if}
	{/if}
</div>

<style>
	.bulk-notice {
		margin: 0 0 0.5rem;
		font-size: 0.85rem;
	}
	.domain-description {
		white-space: pre-wrap;
		margin: 0 0 1.25rem;
	}
</style>
