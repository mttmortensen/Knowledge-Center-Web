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
	import KnowledgeNodeTable, { type TickTotals } from '$lib/components/KnowledgeNodeTable.svelte';
	import BulkBar, { runBulk } from '$lib/components/BulkBar.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import MetaPanel, { type MetaRow } from '$lib/components/MetaPanel.svelte';
	import RolePill from '$lib/components/seasons/RolePill.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';
	import { Button, Desk, Dialog, Loading, Pill, RowCursor, Window, ask, toast, useKeys } from '$lib/wb';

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
			{ label: 'Created', value: new Date(domain.CreatedAt).toLocaleDateString() },
			{ label: 'Projects', value: `${projects} of ${nodes.length}` },
			{ label: 'Last used', value: new Date(domain.LastUsed).toLocaleDateString() },
			{ label: 'Log entries', value: `${logTotal}` },
			{ label: 'Last updated', value: new Date(domain.LastUpdated).toLocaleDateString() },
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
	async function deleteSelected() {
		const n = selectedNodes.length;
		const yes = await ask({
			title: `Delete ${n} ${n === 1 ? 'node' : 'nodes'}?`,
			body: `Permanently delete ${n} ${n === 1 ? 'knowledge node' : 'knowledge nodes'} and all their log entries and actions? This cannot be undone.`,
			confirm: 'Delete',
			cancel: 'Keep them',
			danger: true
		});
		if (!yes) return;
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
		const yes = await ask({
			title: archived ? 'Archive this domain?' : 'Unarchive this domain?',
			body: archived
				? 'Its knowledge nodes are archived with it. You can unarchive it later.'
				: 'Its knowledge nodes are restored with it.',
			confirm: archived ? 'Archive' : 'Unarchive'
		});
		if (!yes) return;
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
		const yes = await ask({
			title: 'Delete this domain?',
			body:
				`Permanently delete “${domain?.DomainName}” along with its ${nodeCount} ` +
				`knowledge ${nodeCount === 1 ? 'node' : 'nodes'} and all their log entries and actions? ` +
				'This cannot be undone.',
			confirm: 'Delete',
			cancel: 'Keep it',
			danger: true
		});
		if (!yes) return;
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
			toast.show(`Created ${nodeTitle}`);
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

	const cursor = new RowCursor();
	// A dialog pushes its own key scope, so these only run while none is open.
	useKeys(() => [
		{ key: 'F2', label: 'New node', run: () => (showCreateNode = true), disabled: !domain || domain.IsArchived },
		...cursor.keys('Open node', { checkable: true }),
		{ key: 'Esc', label: 'Back', run: () => history.back() }
	]);

	function startEdit() {
		if (!domain) return;
		editName = domain.DomainName;
		editDescription = domain.DomainDescription;
		editStatus = domain.DomainStatus;
		editing = true;
	}
</script>

<Desk>
	<div class="desk-col" style="--basis:960px">
		<Window title="{domain?.IsArchived ? 'Archived Domains' : 'Domains'} / {domain?.DomainName ?? '…'}">
			{#snippet status()}
				<a href={domain?.IsArchived ? '/domains?archived=1' : '/domains'}
					>◂ {domain?.IsArchived ? 'Archived Domains' : 'All domains'}</a
				>
			{/snippet}
			{#if loading}
				<Loading label="Loading knowledge nodes…" />
			{:else if !domain}
				<p class="problem inset">{error || 'Domain not found.'}</p>
			{:else}
				<div class="win-section">
					<div class="title-row">
						<h1>{domain.DomainName}</h1>
						<span class="pills">
							{#if seasonRole && currentSeason.season}
								<a href="/seasons/{currentSeason.season.SeasonId}" title={currentSeason.season.Name}>
									<RolePill role={seasonRole} label="{seasonRole} this season" />
								</a>
							{/if}
							{#if domain.IsArchived}<Pill status="archived">Archived</Pill>{/if}
							<Pill variant={domain.DomainStatus === 'Active' ? 'outline' : 'dashed'}>{domain.DomainStatus}</Pill>
						</span>
					</div>
					{#if domain.IsArchived && domain.ArchivedAt}
						<p class="hint">Archived {new Date(domain.ArchivedAt).toLocaleString()}</p>
					{/if}
					{#if error}<p class="problem">{error}</p>{/if}

					<h2 class="section-cap">Details</h2>
					<MetaPanel rows={metaRows} columns={2} />

					<h2 class="section-cap">Description</h2>
					<p class="description">{domain.DomainDescription || 'No description yet.'}</p>

					<div class="buttons">
						<Button onclick={startEdit} disabled={auth.isDemo}>Edit</Button>
						{#if domain.IsArchived}
							<Button onclick={() => setArchived(false)} disabled={auth.isDemo || archiving}>Unarchive</Button>
							<Button variant="danger" onclick={deleteDomain} disabled={auth.isDemo}>Delete</Button>
						{:else}
							<Button onclick={() => setArchived(true)} disabled={auth.isDemo || archiving}>Archive</Button>
						{/if}
					</div>
					{#if auth.isDemo}
						<p class="hint">Editing, archiving and deleting are disabled in demo mode.</p>
					{/if}
				</div>
			{/if}
		</Window>

		{#if domain}
			<Window title="Knowledge Nodes">
				{#snippet status()}{domain?.KnowledgeNodes.length ?? 0}
					{domain?.KnowledgeNodes.length === 1 ? 'node' : 'nodes'}{#if bulkNotice}
						· {bulkNotice}{/if}{/snippet}
				{#snippet statusEnd()}Tracking = focus time · Ticks{/snippet}
				<div class="toolbar">
					<Button variant="default" onclick={() => (showCreateNode = true)} disabled={domain.IsArchived}>New node</Button>
				</div>
				{#if domain.KnowledgeNodes.length === 0}
					<p class="empty">No knowledge nodes in this domain.</p>
				{:else}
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
					<div {@attach cursor.attach}>
						<KnowledgeNodeTable
							nodes={domain.KnowledgeNodes}
							{logCounts}
							{actionCounts}
							{learnCounts}
							{tickTotals}
							{selected}
						/>
					</div>
				{/if}
			</Window>
		{/if}
	</div>
</Desk>

<Dialog open={editing} title="Edit domain" onclose={() => (editing = false)} width="540px">
	<form id="edit-domain" class="form-stack" onsubmit={saveEdit}>
		<div>
			<label for="edit-name">Name</label>
			<input id="edit-name" type="text" bind:value={editName} required />
		</div>
		<div>
			<label for="edit-description">Description</label>
			<textarea id="edit-description" rows="4" bind:value={editDescription}></textarea>
		</div>
		<div>
			<label for="edit-status">Status</label>
			<select id="edit-status" bind:value={editStatus}>
				<option>Active</option>
				<option>Inactive</option>
			</select>
		</div>
	</form>
	{#snippet actions()}
		<Button onclick={() => (editing = false)}>Cancel</Button>
		<Button type="submit" form="edit-domain" variant="default" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
	{/snippet}
</Dialog>

<Dialog open={showCreateNode} title="New knowledge node" onclose={() => (showCreateNode = false)} width="560px">
	<form id="new-node" class="form-stack" onsubmit={createNode}>
		<div>
			<label for="node-title">Title</label>
			<!-- svelte-ignore a11y_autofocus -->
			<input id="node-title" type="text" bind:value={nodeTitle} required autofocus />
		</div>
		<div class="pair">
			<div>
				<label for="node-type">Type</label>
				<select id="node-type" bind:value={nodeType}>
					<option>Concept</option>
					<option>Project</option>
				</select>
			</div>
			<div>
				<label for="node-status">Status</label>
				<select id="node-status" bind:value={nodeStatus}>
					<option>Exploring</option>
					<option>Learning</option>
					<option>Mastered</option>
				</select>
			</div>
		</div>
		<div>
			<label for="node-description">Description</label>
			<textarea id="node-description" rows="3" bind:value={nodeDescription}></textarea>
		</div>
		<div>
			<label for="node-confidence">Confidence · {nodeConfidence}/5</label>
			<input id="node-confidence" type="range" min="1" max="5" step="1" bind:value={nodeConfidence} />
		</div>
	</form>
	{#snippet actions()}
		<Button onclick={() => (showCreateNode = false)}>Cancel</Button>
		<Button type="submit" form="new-node" variant="default" disabled={creatingNode || !nodeTitle.trim()}>
			{creatingNode ? 'Creating…' : 'Create node'}
		</Button>
	{/snippet}
</Dialog>

<style>
	.inset {
		margin: 14px;
	}
	.title-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.title-row h1 {
		margin: 0;
		font-size: var(--text-display);
	}
	.pills {
		margin-left: auto;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.pills a:hover {
		background: none;
	}
	.description {
		margin: 0;
		font-family: var(--font-read);
		font-size: 14px;
		white-space: pre-wrap;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}
	.toolbar {
		display: flex;
		justify-content: flex-end;
		padding: 10px 14px;
		border-bottom: var(--line);
	}
</style>
