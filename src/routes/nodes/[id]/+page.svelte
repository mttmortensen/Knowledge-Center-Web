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
	import TrackingTimer from '$lib/components/tracking/TrackingTimer.svelte';
	import TimerHistory from '$lib/components/tracking/TimerHistory.svelte';
	import TickDotChart from '$lib/components/tracking/TickDotChart.svelte';
	import LogTable, { defaultLogSort, sortLogs } from '$lib/components/LogTable.svelte';
	import ActionTable, { openFirstActionSort, sortActions } from '$lib/components/ActionTable.svelte';
	import MetaPanel, { type MetaRow } from '$lib/components/MetaPanel.svelte';
	import Pagination from '$lib/components/Pagination.svelte';
	import BulkBar, { runBulk } from '$lib/components/BulkBar.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import PromoteNodeDialog from '$lib/components/PromoteNodeDialog.svelte';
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
	import ConfidenceInput from '$lib/components/ConfidenceInput.svelte';
	import { Button, Desk, Dialog, Digits, Loading, Pill, RowCursor, Window, ask, toast, useKeys } from '$lib/wb';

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
		if (node) {
			editTitle = node.Title;
			editType = node.NodeType;
			editDescription = node.Description;
			editConfidence = node.ConfidenceLevel;
			editStatus = node.Status;
			editDomainId = node.DomainId;
		}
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
			{ label: 'Created', value: new Date(node.CreatedAt).toLocaleDateString() },
			{
				label: 'Comic titles',
				value: `${logs.filter((l) => !l.Title).length} of ${logs.length}`
			},
			{ label: 'Last updated', value: new Date(node.LastUpdated).toLocaleDateString() },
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
	async function deleteSelectedActions() {
		const n = selectedActionRows.length;
		const yes = await ask({
			title: `Delete ${n} ${n === 1 ? 'action' : 'actions'}?`,
			body: `Permanently delete ${n} ${n === 1 ? 'action' : 'actions'}? This cannot be undone.`,
			confirm: 'Delete',
			cancel: 'Keep them',
			danger: true
		});
		if (!yes) return;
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
	// A new Tick "lands": the ✓ drops in with two ripple rings and the count rolls.
	let landed = $state(0);
	async function tick(undo = false) {
		tickBusy = true;
		tickError = '';
		try {
			if (undo) await trackingApi.uncheck(nodeId);
			else {
				await trackingApi.checkIn(nodeId);
				landed++;
				toast.show(`+ Tick on ${node?.Title ?? 'this node'} · today`);
			}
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
		const yes = await ask({
			title: archived ? 'Archive this knowledge node?' : 'Unarchive this knowledge node?',
			body: archived
				? 'It leaves the lists and the season’s counts until you unarchive it. Its logs and actions stay.'
				: 'It comes back to the lists with its logs and actions.',
			confirm: archived ? 'Archive' : 'Unarchive'
		});
		if (!yes) return;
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
		const yes = await ask({
			title: 'Delete this knowledge node?',
			body: `Permanently delete “${node?.Title}” and all its log entries and actions? This cannot be undone.`,
			confirm: 'Delete',
			cancel: 'Keep it',
			danger: true
		});
		if (!yes) return;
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


	const logCursor = new RowCursor();
	const canTrack = $derived(!!node && !auth.isDemo && !node.IsArchived);
	useKeys(() => [
		{ key: 'F2', label: 'New entry', run: () => goto(`/nodes/${nodeId}/logs/new`) },
		{
			key: 'F3',
			label: 'Start timer',
			run: () => {
				showTimer = true;
				trackingExpanded = true;
			},
			disabled: !canTrack || timer.open || showTimer
		},
		{ key: 'F4', label: 'New action', run: () => goto(`/nodes/${nodeId}/actions/new`) },
		{ key: 'Esc', label: 'Back', run: () => history.back() }
	]);
</script>

<Desk>
	{#if loading}
		<div class="desk-col" style="--basis:640px">
			<Window title="Knowledge Node"><Loading label="Loading the knowledge node…" /></Window>
		</div>
	{:else if !node}
		<div class="desk-col" style="--basis:640px">
			<Window title="Knowledge Node"><p class="problem inset">{error || 'Knowledge node not found.'}</p></Window>
		</div>
	{:else}
		<div class="desk-col" style="--basis:640px; --grow:1.3">
			<Window title="Domains / {domain?.DomainName ?? 'Domain'} / {node.Title}">
				{#snippet status()}<a href="/domains/{node?.DomainId}">◂ {domain?.DomainName ?? 'Domain'}</a>{/snippet}
				<div class="win-section">
					<div class="title-row">
						<h1>{node.Title}</h1>
						<span class="pills">
							{#if node.IsArchived}<Pill status="archived">Archived</Pill>{/if}
							<Pill status={node.Status}>{node.Status}</Pill>
						</span>
					</div>
					{#if node.IsArchived && node.ArchivedAt}
						<p class="hint">Archived {new Date(node.ArchivedAt).toLocaleString()}</p>
					{/if}
					{#if error}<p class="problem">{error}</p>{/if}

					<h2 class="section-cap">Details</h2>
					<MetaPanel rows={metaRows} columns={2} />

					<h2 class="section-cap">Description</h2>
					<p class="description">{node.Description || 'No description yet.'}</p>

					<div class="buttons">
						<Button onclick={startEditing} disabled={auth.isDemo}>Edit</Button>
						{#if node.IsArchived}
							<Button onclick={() => setArchived(false)} disabled={auth.isDemo || archiving}>Unarchive</Button>
							<Button variant="danger" onclick={deleteNode} disabled={auth.isDemo}>Delete</Button>
						{:else}
							<Button onclick={() => setArchived(true)} disabled={auth.isDemo || archiving}>Archive</Button>
							<Button onclick={() => promoteDialog?.open()} disabled={auth.isDemo}>Promote to Domain</Button>
						{/if}
					</div>
					{#if auth.isDemo}
						<p class="hint">Editing, archiving, promoting and deleting are disabled in demo mode.</p>
					{/if}
				</div>
			</Window>

			<Window title="Log Entries" onzoom={() => (logsExpanded = !logsExpanded)}>
				{#snippet status()}{logs.length} {logs.length === 1 ? 'entry' : 'entries'}{/snippet}
				<div class="toolbar">
					<Button variant="default" href="/nodes/{nodeId}/logs/new">New entry</Button>
				</div>
				{#if logsExpanded}
					{#if logs.length === 0}
						<p class="empty">No log entries yet.</p>
					{:else}
						<div {@attach logCursor.attach}>
							<LogTable logs={pagedLogs} bind:sort={logSort} />
						</div>
						<Pagination bind:page={logsPage} totalPages={logsTotalPages} totalItems={logs.length} itemLabel="entries" />
					{/if}
				{/if}
			</Window>

			<Window title="Actions" onzoom={() => (actionsExpanded = !actionsExpanded)}>
				{#snippet status()}{actions.filter((a) => a.Status === 'Open').length} open · {actions.filter(
						(a) => a.Status !== 'Open'
					).length} closed{#if bulkNotice}
						· {bulkNotice}{/if}{/snippet}
				<div class="toolbar">
					<Button variant="default" href="/nodes/{nodeId}/actions/new">New action</Button>
				</div>
				{#if actionsExpanded}
					{#if actions.length === 0}
						<p class="empty">No actions yet.</p>
					{:else}
						<BulkBar
							count={selectedActionRows.length}
							shown={actions.length}
							itemLabel="actions"
							busy={bulkBusy}
							onselectall={() => actions.forEach((a) => selectedActions.add(a.Id))}
							onclear={() => selectedActions.clear()}
						>
							<button
								type="button"
								onclick={completeSelectedActions}
								disabled={bulkBusy || !selectedActionRows.some((a) => a.Status === 'Open')}>Mark complete</button
							>
							<button
								type="button"
								onclick={reopenSelectedActions}
								disabled={bulkBusy || !selectedActionRows.some((a) => a.Status === 'Completed')}>Reopen</button
							>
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
			</Window>
		</div>

		<div class="desk-col" style="--basis:420px">
			<Window title="Learn" onzoom={() => (learnExpanded = !learnExpanded)}>
				{#snippet status()}{learnSessions.length} {learnSessions.length === 1 ? 'session' : 'sessions'}{/snippet}
				<div class="toolbar">
					<Button href="/learn?new=1&node={nodeId}">New session</Button>
				</div>
				{#if learnExpanded}
					{#if learnSessions.length === 0}
						<p class="empty">No Learn sessions yet.</p>
					{:else}
						<div class="sessions">
							{#each learnSessions as session (session.SessionId)}
								<a class="session" href="/learn/{session.SessionId}">
									<span class="session-title">
										<b>{session.Title}</b>
										{#if session.OpenQuestionCount}
											<Pill variant="question">{session.OpenQuestionCount} open</Pill>
										{/if}
									</span>
									<span class="session-sub">
										{session.Topic || 'No topic'} · {session.EntryCount}
										{session.EntryCount === 1 ? 'entry' : 'entries'} · updated {new Date(
											session.UpdatedAt
										).toLocaleDateString()}
									</span>
								</a>
							{/each}
						</div>
					{/if}
				{/if}
			</Window>

			<Window title="Tracking" onzoom={() => (trackingExpanded = !trackingExpanded)}>
				{#snippet status()}{timers.length} {timers.length === 1 ? 'timer' : 'timers'} · {formatMinutes(trackedSeconds)}{/snippet}
				<div class="toolbar">
					{#if ticksToday > 0}
						<span class="today"
							>{#key landed}<span class="mark" class:wb-pop={landed > 0}>✓</span>{/key}
							<Digits text={String(ticksToday)} /> today</span
						>
						<Button small onclick={() => tick(true)} disabled={tickBusy || !canTrack} title="Take back today's latest Tick"
							>Undo</Button
						>
					{/if}
					<Button small onclick={() => tick()} disabled={tickBusy || !canTrack} title="Add a Tick on this node for today"
						>+ Tick</Button
					>
					{#if !showTimer && !timerRunningHere}
						<Button
							small
							variant="default"
							onclick={() => {
								showTimer = true;
								trackingExpanded = true;
							}}>Start a timer</Button
						>
					{/if}
				</div>
				{#if trackingExpanded}
					<div class="win-section">
						{#if showTimer || timerRunningHere}
							<TrackingTimer node={{ Id: node.Id, Title: node.Title }} />
							{#if !timer.open}
								<Button small onclick={() => (showTimer = false)}>Close timer</Button>
							{/if}
						{/if}
						{#if tickError}<p class="problem">{tickError}</p>{/if}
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
						<p class="empty rule">No timers yet.</p>
					{:else}
						<div class="rule"><TimerHistory sessions={timers} pageSize={PAGE_SIZE} /></div>
					{/if}
				{/if}
			</Window>
		</div>

		<PromoteNodeDialog
			bind:this={promoteDialog}
			{nodeId}
			nodeTitle={node.Title}
			logCount={logs.length}
			actionCount={actions.length}
		/>
	{/if}
</Desk>

<!-- Edit: the Get Info board's form. -->
<Dialog open={editing} title="{node?.Title ?? 'Node'} · Info" onclose={() => (editing = false)} width="640px">
	<form id="edit-node" class="info" onsubmit={saveEdit}>
		<label for="edit-title">Name</label>
		<input id="edit-title" type="text" bind:value={editTitle} required />

		<label for="edit-domain">Domain</label>
		<select id="edit-domain" bind:value={editDomainId}>
			{#each domainOptions as d (d.DomainId)}
				<option value={d.DomainId}>{d.DomainName}{d.IsArchived ? ' (archived)' : ''}</option>
			{/each}
		</select>

		<label for="edit-type">Type</label>
		<select id="edit-type" bind:value={editType}>
			<option>Concept</option>
			<option>Project</option>
		</select>

		<label for="edit-status">Status</label>
		<select id="edit-status" bind:value={editStatus}>
			<option>Exploring</option>
			<option>Learning</option>
			<option>Mastered</option>
		</select>

		<label for="edit-confidence">Confidence</label>
		<ConfidenceInput id="edit-confidence" bind:value={editConfidence} />

		<label for="edit-description">Description</label>
		<textarea id="edit-description" rows="4" bind:value={editDescription}></textarea>
	</form>
	{#snippet actions()}
		<Button onclick={() => (editing = false)}>Cancel</Button>
		<Button type="submit" form="edit-node" variant="default" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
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
		font-size: 30px;
	}
	.pills {
		margin-left: auto;
		display: flex;
		gap: 8px;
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
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 10px;
		padding: 10px 14px;
		border-bottom: var(--line);
	}
	.today {
		display: inline-flex;
		align-items: baseline;
		gap: 6px;
		font-family: var(--font-ui);
		margin-right: auto;
	}
	.today .mark {
		display: inline-block;
	}
	.rule {
		border-top: var(--line);
	}
	.sessions {
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.session {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 12px 14px;
		border: var(--line);
		border-radius: var(--radius-win);
		box-shadow: var(--shadow-menu);
		color: var(--ink);
		text-decoration: none;
	}
	.session:hover {
		background: var(--head);
		color: var(--ink);
	}
	.session-title {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		font-family: var(--font-ui);
		font-size: 20px;
	}
	.session-sub {
		font-family: var(--font-ui);
		font-size: var(--text-label);
	}
	/* Get Info: labels in a 120px column, fields beside them. */
	.info {
		display: grid;
		grid-template-columns: 120px minmax(0, 1fr);
		gap: 14px;
		align-items: center;
	}
	.info label {
		margin: 0;
	}
	.info label[for='edit-description'],
	.info label[for='edit-confidence'] {
		align-self: start;
		padding-top: 6px;
	}
	@media (max-width: 560px) {
		.info {
			grid-template-columns: 1fr;
			gap: 6px;
		}
	}
</style>
