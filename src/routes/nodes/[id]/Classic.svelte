<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { logEntriesApi } from '$lib/api/logEntries';
	import { actionsApi } from '$lib/api/actions';
	import { learnApi } from '$lib/api/learn';
	import { domainsApi } from '$lib/api/domains';
	import { trackingApi } from '$lib/api/tracking';
	import { timer } from '$lib/stores/timer.svelte';
	import { formatMinutes } from '$lib/tracking/format';
	import TrackingTimer from '$lib/classic/components/tracking/TrackingTimer.svelte';
	import TimerHistory from '$lib/classic/components/tracking/TimerHistory.svelte';
	import TickDotChart from '$lib/classic/components/tracking/TickDotChart.svelte';
	import LogTable, { defaultLogSort, sortLogs } from '$lib/classic/components/LogTable.svelte';
	import ActionTable, { openFirstActionSort, sortActions } from '$lib/classic/components/ActionTable.svelte';
	import MetaPanel, { type MetaRow } from '$lib/classic/components/MetaPanel.svelte';
	import Pagination from '$lib/classic/components/Pagination.svelte';
	import BulkBar, { runBulk } from '$lib/classic/components/BulkBar.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import PromoteNodeDialog from '$lib/classic/components/PromoteNodeDialog.svelte';
	import type {
		Domain,
		KnowledgeNodeWithLogs,
		LogEntry,
		ActionItem,
		LearnSession,
		KnowledgeNodeTicks,
		TrackingCheckIn,
		TrackingSession
	} from '$lib/types/api';
	import { auth } from '$lib/stores/auth.svelte';
	import { DemoForbiddenError } from '$lib/api/client';

	const nodeId = $derived(Number(page.params.id));

	let node = $state<KnowledgeNodeWithLogs | null>(null);
	let domain = $state<Domain | null>(null);
	let logs = $state<LogEntry[]>([]);
	let actions = $state<ActionItem[]>([]);
	let learnSessions = $state<LearnSession[]>([]);
	// Completed focus timers on this node, and its tick-off totals (days ticked
	// off, streaks). Both reload whenever a timer or tick-off changes.
	let timers = $state<TrackingSession[]>([]);
	let nodeTicks = $state<KnowledgeNodeTicks | null>(null);
	let tickOffs = $state<TrackingCheckIn[]>([]);
	let tickBusy = $state(false);
	let tickError = $state('');
	const trackedSeconds = $derived(timers.reduce((sum, t) => sum + t.FocusedSeconds, 0));
	let loading = $state(true);
	let error = $state('');

	let logsExpanded = $state(true);
	let actionsExpanded = $state(true);
	let learnExpanded = $state(true);
	let trackingExpanded = $state(true);
	// The timer form stays tucked away until asked for, unless this node's timer is running.
	let showTimer = $state(false);
	const timerRunningHere = $derived(timer.session?.NodeId === nodeId);

	const PAGE_SIZE = 6;
	let logsPage = $state(1);
	let actionsPage = $state(1);

	// Sorting happens here rather than inside the tables so that it covers every
	// row, not just the page currently on screen. The tables re-sort the slice
	// they're handed with the same comparator, which leaves it untouched.
	let logSort = $state({ ...defaultLogSort });
	let actionSort = $state({ ...openFirstActionSort });

	const sortedLogs = $derived(sortLogs(logs, logSort));
	const sortedActions = $derived(sortActions(actions, actionSort));

	const logsTotalPages = $derived(Math.max(1, Math.ceil(logs.length / PAGE_SIZE)));
	const actionsTotalPages = $derived(Math.max(1, Math.ceil(actions.length / PAGE_SIZE)));
	const pagedLogs = $derived(sortedLogs.slice((logsPage - 1) * PAGE_SIZE, logsPage * PAGE_SIZE));
	const pagedActions = $derived(
		sortedActions.slice((actionsPage - 1) * PAGE_SIZE, actionsPage * PAGE_SIZE)
	);

	// Re-sorting reshuffles which rows land on which page, so start over at the top.
	$effect(() => {
		logSort;
		logsPage = 1;
	});
	$effect(() => {
		actionSort;
		actionsPage = 1;
	});

	let editing = $state(false);
	let editTitle = $state('');
	let editType = $state('');
	let editDescription = $state('');
	let editConfidence = $state(3);
	let editStatus = $state('');
	let editDomainId = $state(0);
	let saving = $state(false);

	// Archived domains can't be moved into, but the current one stays listed
	// so the select still shows where the node lives today.
	let domainChoices = $state<Domain[]>([]);
	const domainOptions = $derived.by(() => {
		const all =
			domain && !domainChoices.some((d) => d.DomainId === domain!.DomainId)
				? [...domainChoices, domain]
				: domainChoices;
		return [...all].sort((a, b) => a.DomainName.localeCompare(b.DomainName));
	});

	function startEditing() {
		editing = true;
		domainsApi
			.getAll()
			.then((d) => (domainChoices = d))
			.catch(() => (domainChoices = []));
	}

	const metaRows: MetaRow[] = $derived.by(() => {
		if (!node) return [];
		return [
			{
				label: 'Domain',
				value: domain?.DomainName ?? `Domain ${node.DomainId}`,
				href: `/domains/${node.DomainId}`
			},
			{ label: 'Type', value: node.NodeType },
			{ label: 'Status', value: node.Status, pill: 'default' },
			{ label: 'Confidence', value: `${node.ConfidenceLevel} / 5` },
			{
				label: 'Log titles',
				value: `${logs.filter((l) => l.Title).length} of ${logs.length}`
			},
			{ label: 'Created', value: new Date(node.CreatedAt).toLocaleString() },
			{
				label: 'Comic titles',
				value: `${logs.filter((l) => !l.Title).length} of ${logs.length}`
			},
			{ label: 'Last updated', value: new Date(node.LastUpdated).toLocaleString() },
			{ label: 'Learn', value: learnSummary(learnSessions) },
			{
				label: 'Ticks',
				value: nodeTicks
					? `${nodeTicks.Ticks} over ${nodeTicks.TickDays ?? nodeTicks.Ticks} ${(nodeTicks.TickDays ?? nodeTicks.Ticks) === 1 ? 'day' : 'days'} · streak ${nodeTicks.CurrentStreak} (best ${nodeTicks.LongestStreak})`
					: '0'
			},
			{
				label: 'Focus timers',
				value: `${timers.length} · ${formatMinutes(trackedSeconds)}`
			},
			{ label: 'Node ID', value: `#${node.Id}` }
		];
	});

	/** "2 sessions · 1 open question" for the Learn meta row. */
	function learnSummary(sessions: LearnSession[]): string {
		const open = sessions.reduce((sum, s) => sum + s.OpenQuestionCount, 0);
		return `${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'} · ${open} open ${open === 1 ? 'question' : 'questions'}`;
	}

	// Open first, newest first; then completed, most recently completed first.
	function orderActions(open: ActionItem[], completed: ActionItem[]): ActionItem[] {
		const time = (a: ActionItem) => new Date(a.CompletedAt ?? a.CreatedAt).getTime();
		return [...[...open].sort((a, b) => time(b) - time(a)), ...[...completed].sort((a, b) => time(b) - time(a))];
	}

	// Checked actions, across every page of the table.
	const selectedActions = new SvelteSet<number>();
	const selectedActionRows = $derived(actions.filter((a) => selectedActions.has(a.Id)));
	let bulkBusy = $state(false);
	let bulkNotice = $state('');

	async function bulkActions(verb: string, targets: ActionItem[], run: (id: number) => Promise<unknown>) {
		if (targets.length === 0) return;
		bulkBusy = true;
		bulkNotice = '';
		error = '';
		const { done, failed } = await runBulk(targets.map((a) => a.Id), run);
		for (const id of done) selectedActions.delete(id);
		bulkNotice = `${verb} ${done.length} ${done.length === 1 ? 'action' : 'actions'}.`;
		if (failed.length) error = `${failed.length} couldn't be ${verb.toLowerCase()}: ${failed[0].reason}`;
		try {
			const [open, completed] = await Promise.all([
				actionsApi.getOpenForNode(nodeId),
				actionsApi.getCompletedForNode(nodeId)
			]);
			actions = orderActions(open, completed);
			if (actionsPage > actionsTotalPages) actionsPage = actionsTotalPages;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to reload actions.';
		}
		bulkBusy = false;
	}

	// No follow-up note here; add one later from the action's page.
	const completeSelectedActions = () =>
		bulkActions('Completed', selectedActionRows.filter((a) => a.Status === 'Open'), (id) => actionsApi.complete(id));
	const reopenSelectedActions = () =>
		bulkActions('Reopened', selectedActionRows.filter((a) => a.Status === 'Completed'), (id) => actionsApi.reopen(id));
	function deleteSelectedActions() {
		const n = selectedActionRows.length;
		if (!confirm(`Permanently delete ${n} ${n === 1 ? 'action' : 'actions'}? This cannot be undone.`)) return;
		bulkActions('Deleted', selectedActionRows, (id) => actionsApi.delete(id));
	}

	async function load() {
		loading = true;
		error = '';
		try {
			const [nodeResult, logsResult, openActionsResult, completedActionsResult] = await Promise.all([
				knowledgeNodesApi.getById(nodeId),
				logEntriesApi.getAll(nodeId),
				actionsApi.getOpenForNode(nodeId),
				actionsApi.getCompletedForNode(nodeId)
			]);
			node = nodeResult;
			logsPage = 1;
			actionsPage = 1;
			domainsApi
				.getById(nodeResult.DomainId)
				.then((d) => (domain = d))
				.catch(() => (domain = null));
			// The API has no per-node filter for sessions, so pick this node's out of
			// the full list. Loaded on the side so a Learn failure doesn't blank the page.
			learnApi
				.getSessions()
				.then((all) => (learnSessions = all.filter((s) => s.NodeId === nodeId)))
				.catch(() => (learnSessions = []));
			logs = [...logsResult].sort(
				(a, b) => new Date(b.EntryDate).getTime() - new Date(a.EntryDate).getTime()
			);
			actions = orderActions(openActionsResult, completedActionsResult);
			editTitle = node.Title;
			editType = node.NodeType;
			editDescription = node.Description;
			editConfidence = node.ConfidenceLevel;
			editStatus = node.Status;
			editDomainId = node.DomainId;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load knowledge node.';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	// Tracking loads on its own, and again whenever a timer or tick-off changes.
	async function loadTracking(id: number) {
		const [sessions, details, checkIns] = await Promise.all([
			trackingApi.getSessions({ nodeId: id, status: 'Completed', limit: 500 }).catch(() => []),
			knowledgeNodesApi.getById(id).catch(() => null),
			trackingApi.getCheckIns({ nodeId: id }).catch(() => [])
		]);
		timers = sessions;
		tickOffs = checkIns;
		nodeTicks = details?.Ticks ?? null;
	}

	// Every click adds a Tick; Undo takes back today's latest.
	async function tick(undo = false) {
		tickBusy = true;
		tickError = '';
		try {
			if (undo) await trackingApi.uncheck(nodeId);
			else await trackingApi.checkIn(nodeId);
			timer.changed();
		} catch (err) {
			tickError = err instanceof Error ? err.message : 'Failed to update today’s Ticks.';
		} finally {
			tickBusy = false;
		}
	}

	const ticksToday = $derived(nodeTicks?.TicksToday ?? (nodeTicks?.TickedToday ? 1 : 0));

	$effect(() => {
		timer.version;
		loadTracking(nodeId);
	});

	async function saveEdit(event: SubmitEvent) {
		event.preventDefault();
		saving = true;
		error = '';
		try {
			await knowledgeNodesApi.update(nodeId, {
				Title: editTitle,
				NodeType: editType,
				Description: editDescription,
				ConfidenceLevel: editConfidence,
				Status: editStatus
			});
			if (editDomainId !== node?.DomainId) await knowledgeNodesApi.move(nodeId, editDomainId);
			editing = false;
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to update knowledge node.';
		} finally {
			saving = false;
		}
	}

	let archiving = $state(false);

	async function setArchived(archived: boolean) {
		if (!confirm(archived ? 'Archive this knowledge node?' : 'Unarchive this knowledge node?')) return;
		archiving = true;
		error = '';
		try {
			await (archived ? knowledgeNodesApi.archive(nodeId) : knowledgeNodesApi.unarchive(nodeId));
			await load();
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: `Failed to ${archived ? 'archive' : 'unarchive'} knowledge node.`;
		} finally {
			archiving = false;
		}
	}

	let promoteDialog = $state<PromoteNodeDialog>();

	async function deleteNode() {
		if (
			!confirm(
				`Permanently delete "${node?.Title}" and all its log entries and actions? This cannot be undone.`
			)
		)
			return;
		try {
			await knowledgeNodesApi.delete(nodeId);
			goto('/nodes?archived=1');
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to delete knowledge node.';
		}
	}

</script>

<div class="container wide">
	<div class="breadcrumb">
		<a href="/domains">Domains</a> /
		<a href="/domains/{node?.DomainId}">{domain?.DomainName ?? 'Domain'}</a> / {node?.Title ?? '…'}
	</div>

	{#if error}
		<div class="error-banner">{error}</div>
	{/if}

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if node}
		<div class="card">
			{#if editing}
				<form onsubmit={saveEdit}>
					<div class="field">
						<label for="edit-title">Title</label>
						<input id="edit-title" type="text" bind:value={editTitle} required />
					</div>
					<div class="field">
						<label for="edit-domain">Domain</label>
						<select id="edit-domain" bind:value={editDomainId}>
							{#each domainOptions as d (d.DomainId)}
								<option value={d.DomainId}>
									{d.DomainName}{d.IsArchived ? ' (archived)' : ''}
								</option>
							{/each}
						</select>
					</div>
					<div class="field">
						<label for="edit-type">Type</label>
						<select id="edit-type" bind:value={editType}>
							<option>Concept</option>
							<option>Project</option>
						</select>
					</div>
					<div class="field">
						<label for="edit-description">Description</label>
						<textarea id="edit-description" rows="3" bind:value={editDescription}></textarea>
					</div>
					<div class="field">
						<label for="edit-confidence">Confidence (1-5)</label>
						<input id="edit-confidence" type="number" min="1" max="5" bind:value={editConfidence} />
					</div>
					<div class="field">
						<label for="edit-status">Status</label>
						<select id="edit-status" bind:value={editStatus}>
							<option>Exploring</option>
							<option>Learning</option>
							<option>Mastered</option>
						</select>
					</div>
					<div class="row">
						<button type="submit" class="primary" disabled={saving}>
							{saving ? 'Saving…' : 'Save'}
						</button>
						<button
							type="button"
							onclick={() => {
								editing = false;
								editDomainId = node!.DomainId;
							}}>Cancel</button
						>
					</div>
				</form>
			{:else}
				<div class="row-between">
					<h1>{node.Title}</h1>
					<div class="row">
						{#if node.IsArchived}
							<span class="tag-pill archived">Archived</span>
						{/if}
						<span class="tag-pill">{node.Status}</span>
					</div>
				</div>
				{#if node.IsArchived && node.ArchivedAt}
					<p class="muted">Archived {new Date(node.ArchivedAt).toLocaleString()}</p>
				{/if}

				<h2 class="section-heading">Details</h2>
				<MetaPanel rows={metaRows} columns={2} />

				<h2 class="section-heading">Description</h2>
				<p class="node-description">{node.Description || 'No description yet.'}</p>

				<div class="row">
					<button onclick={startEditing} disabled={auth.isDemo}>Edit</button>
					{#if node.IsArchived}
						<button onclick={() => setArchived(false)} disabled={auth.isDemo || archiving}>
							Unarchive
						</button>
						<button class="danger" onclick={deleteNode} disabled={auth.isDemo}>Delete</button>
					{:else}
						<button onclick={() => setArchived(true)} disabled={auth.isDemo || archiving}>
							Archive
						</button>
						<button onclick={() => promoteDialog?.open()} disabled={auth.isDemo}>
							Promote to Domain
						</button>
					{/if}
				</div>
				{#if auth.isDemo}
					<p class="muted">Editing, archiving, promoting and deleting are disabled in demo mode.</p>
				{/if}
			{/if}
		</div>

		<section class="table-section">
			<div class="row-between">
				<button
					type="button"
					class="section-toggle"
					onclick={() => (logsExpanded = !logsExpanded)}
					aria-expanded={logsExpanded}
				>
					<span class="chevron" class:collapsed={!logsExpanded}>▾</span>
					<h2>Log Entries</h2>
				</button>
				<a href="/nodes/{nodeId}/logs/new"><button class="primary">New entry</button></a>
			</div>

			{#if logsExpanded}
				{#if logs.length === 0}
					<div class="empty-state">No log entries yet.</div>
				{:else}
					<LogTable logs={pagedLogs} bind:sort={logSort} />
					<Pagination
						bind:page={logsPage}
						totalPages={logsTotalPages}
						totalItems={logs.length}
						itemLabel="entries"
					/>
				{/if}
			{/if}
		</section>

		<section class="table-section">
			<div class="row-between">
				<button
					type="button"
					class="section-toggle"
					onclick={() => (actionsExpanded = !actionsExpanded)}
					aria-expanded={actionsExpanded}
				>
					<span class="chevron" class:collapsed={!actionsExpanded}>▾</span>
					<h2>Actions</h2>
				</button>
				<a href="/nodes/{nodeId}/actions/new"><button class="primary">New action</button></a>
			</div>

			{#if actionsExpanded}
				{#if actions.length === 0}
					<div class="empty-state">No actions yet.</div>
				{:else}
					{#if bulkNotice}
						<p class="muted bulk-notice">{bulkNotice}</p>
					{/if}
					<BulkBar
						count={selectedActionRows.length}
						shown={actions.length}
						itemLabel="actions"
						busy={bulkBusy}
						onselectall={() => actions.forEach((a) => selectedActions.add(a.Id))}
						onclear={() => selectedActions.clear()}
					>
						<button type="button" class="primary" onclick={completeSelectedActions}
							disabled={bulkBusy || !selectedActionRows.some((a) => a.Status === 'Open')}>Mark complete</button>
						<button type="button" onclick={reopenSelectedActions}
							disabled={bulkBusy || !selectedActionRows.some((a) => a.Status === 'Completed')}>Reopen</button>
						<button type="button" class="danger" onclick={deleteSelectedActions} disabled={bulkBusy}>Delete</button>
					</BulkBar>
					<ActionTable actions={pagedActions} bind:sort={actionSort} selected={selectedActions} />
					<Pagination
						bind:page={actionsPage}
						totalPages={actionsTotalPages}
						totalItems={actions.length}
						itemLabel="actions"
					/>
				{/if}
			{/if}
		</section>

		<section class="table-section">
			<div class="row-between">
				<button
					type="button"
					class="section-toggle"
					onclick={() => (learnExpanded = !learnExpanded)}
					aria-expanded={learnExpanded}
				>
					<span class="chevron" class:collapsed={!learnExpanded}>▾</span>
					<h2>Learn</h2>
				</button>
				<a href="/learn?new=1&node={nodeId}"><button class="primary">New session</button></a>
			</div>

			{#if learnExpanded}
				{#if learnSessions.length === 0}
					<div class="empty-state">No Learn sessions yet.</div>
				{:else}
					{#each learnSessions as session (session.SessionId)}
						<a class="card card-link learn-session" href="/learn/{session.SessionId}">
							<div class="row-between">
								<strong>{session.Title}</strong>
								{#if session.OpenQuestionCount}
									<span class="tag-pill warn">{session.OpenQuestionCount} open</span>
								{/if}
							</div>
							<div class="muted">
								{session.Topic || 'No topic'}
								· {session.EntryCount} {session.EntryCount === 1 ? 'entry' : 'entries'}
								· updated {new Date(session.UpdatedAt).toLocaleDateString()}
							</div>
						</a>
					{/each}
				{/if}
			{/if}
		</section>

		<section class="table-section">
			<div class="row-between">
				<button
					type="button"
					class="section-toggle"
					onclick={() => (trackingExpanded = !trackingExpanded)}
					aria-expanded={trackingExpanded}
				>
					<span class="chevron" class:collapsed={!trackingExpanded}>▾</span>
					<h2>Tracking</h2>
				</button>
				<div class="row">
					{#if ticksToday > 0}
						<span class="ticked-today">✓ {ticksToday} today</span>
						<button
							class="link"
							onclick={() => tick(true)}
							disabled={tickBusy || auth.isDemo || node.IsArchived}
							title="Take back today's latest Tick">Undo</button
						>
					{/if}
					<button
						onclick={() => tick()}
						disabled={tickBusy || auth.isDemo || node.IsArchived}
						title="Add a Tick on this node for today"
					>
						+ Tick
					</button>
					{#if !showTimer && !timerRunningHere}
						<button
							class="primary"
							onclick={() => {
								showTimer = true;
								trackingExpanded = true;
							}}>Start a timer</button
						>
					{/if}
				</div>
			</div>

			{#if trackingExpanded}
				{#if showTimer || timerRunningHere}
					<div class="card timer-card">
						<TrackingTimer node={{ Id: node.Id, Title: node.Title }} />
						{#if !timer.open}
							<button class="link" onclick={() => (showTimer = false)}>Close</button>
						{/if}
					</div>
				{/if}
				{#if tickError}
					<div class="error-banner">{tickError}</div>
				{/if}
				<div class="card ticks-card">
					<h3>Ticks</h3>
					<TickDotChart
						checkIns={tickOffs}
						showNames={false}
						ranges={[
							{ label: '7 days', days: 7 },
							{ label: '30 days', days: 30 },
							{ label: '90 days', days: 90 },
							{ label: 'Year', days: 365 },
							{ label: 'All', days: null }
						]}
					/>
				</div>
				{#if timers.length === 0}
					<div class="empty-state">No timers yet.</div>
				{:else}
					<TimerHistory sessions={timers} pageSize={PAGE_SIZE} />
				{/if}
			{/if}
		</section>

		<PromoteNodeDialog
			bind:this={promoteDialog}
			{nodeId}
			nodeTitle={node.Title}
			logCount={logs.length}
			actionCount={actions.length}
		/>
	{/if}
</div>

<style>
	.bulk-notice {
		margin: 0 0 0.5rem;
		font-size: 0.85rem;
	}
	.node-description {
		white-space: pre-wrap;
		margin: 0 0 1.25rem;
	}
	.container.wide {
		max-width: 1200px;
	}
	.table-section {
		width: 100%;
	}
	.table-section + .table-section {
		margin-top: 2rem;
	}
	.section-toggle {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		background: none;
		border: none;
		padding: 0;
		cursor: pointer;
	}
	.section-toggle h2 {
		margin: 0;
	}
	.chevron {
		display: inline-block;
		color: var(--text-muted);
		transition: transform 0.15s ease;
	}
	.chevron.collapsed {
		transform: rotate(-90deg);
	}
	.row-between + .learn-session {
		margin-top: 1rem;
	}
	.learn-session .muted {
		margin-top: 0.3rem;
	}
	.ticked-today {
		color: var(--success);
		font-size: 0.9rem;
		white-space: nowrap;
	}
	.row > button.link {
		background: none;
		border: 0;
		padding: 0;
		color: var(--text-muted);
		font-size: 0.85rem;
	}
	.timer-card {
		margin-top: 1rem;
	}
	.ticks-card {
		margin: 1rem 0;
	}
	.ticks-card h3 {
		margin: 0 0 0.5rem;
		font-size: 1rem;
	}
	.timer-card .link {
		background: none;
		border: 0;
		padding: 0;
		margin-top: 0.5rem;
		color: var(--text-muted);
		font-size: 0.85rem;
	}
	.row-between + .empty-state,
	.row-between + :global(.table-wrap) {
		margin-top: 1rem;
	}
	.tag-pill.warn {
		color: var(--warning);
		border-color: var(--warning);
	}
</style>
