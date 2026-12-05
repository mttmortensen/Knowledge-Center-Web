<script lang="ts">
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { actionsApi } from '$lib/api/actions';
	import ActionTable from '$lib/components/ActionTable.svelte';
	import FilterBar from '$lib/components/FilterBar.svelte';
	import BulkBar, { runBulk } from '$lib/components/BulkBar.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { ANY, matchesQuery, matchesSelect, type FilterSelect } from '$lib/utils/tableFilter';
	import type { KnowledgeNode, ActionItem } from '$lib/types/api';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import GroupBar from '$lib/components/GroupBar.svelte';
	import { Button, Desk, Loading, Pill, RowCursor, Window, ask, useKeys } from '$lib/wb';

	type NodeGroup = { node: KnowledgeNode; actions: ActionItem[] };

	let allActions = $state<ActionItem[]>([]);
	let nodesById = $state<Map<number, KnowledgeNode>>(new Map());
	let loading = $state(true);
	let error = $state('');

	let search = $state('');
	// Open-only is the landing view; "All statuses" is a deliberate choice here.
	let filters = $state<Record<string, string>>({ node: ANY, status: 'Open' });

	/** Actions whose node is gone are dropped everywhere, filters included. */
	const knownActions = $derived(
		allActions.filter((action) => nodesById.has(action.KnowledgeNodeId))
	);

	const filterSelects = $derived.by((): FilterSelect[] => {
		const nodeIds = new Set(knownActions.map((action) => action.KnowledgeNodeId));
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
				key: 'status',
				label: 'Status',
				allLabel: 'All statuses',
				options: [
					{ value: 'Open', label: 'Open' },
					{ value: 'Completed', label: 'Closed' }
				]
			}
		];
	});

	const visibleActions = $derived(
		knownActions.filter(
			(action) =>
				matchesQuery(
					search,
					action.ActionText,
					nodesById.get(action.KnowledgeNodeId)?.Title
				) &&
				matchesSelect(filters.node, action.KnowledgeNodeId) &&
				matchesSelect(filters.status, action.Status)
		)
	);

	const groups = $derived.by((): NodeGroup[] => {
		const byNode = new Map<number, ActionItem[]>();
		for (const action of visibleActions) {
			if (!byNode.has(action.KnowledgeNodeId)) byNode.set(action.KnowledgeNodeId, []);
			byNode.get(action.KnowledgeNodeId)!.push(action);
		}
		// Row order within a group is the table's job — each ActionTable keeps its
		// own sort, so groups sort independently.
		return [...byNode.entries()]
			.map(([nodeId, nodeActions]) => ({ node: nodesById.get(nodeId)!, actions: nodeActions }))
			.sort((a, b) => a.node.Title.localeCompare(b.node.Title));
	});

	// Bulk edits only touch what the filters show, so a hidden row is never changed by surprise.
	const selected = new SvelteSet<number>();
	const selectedShown = $derived(visibleActions.filter((a) => selected.has(a.Id)));
	let bulkBusy = $state(false);
	let bulkNotice = $state('');

	async function bulk(verb: string, targets: ActionItem[], run: (id: number) => Promise<unknown>) {
		if (targets.length === 0) return;
		bulkBusy = true;
		bulkNotice = '';
		error = '';
		const { done, failed } = await runBulk(targets.map((a) => a.Id), run);
		for (const id of done) selected.delete(id);
		bulkNotice = `${verb} ${done.length} ${done.length === 1 ? 'action' : 'actions'}.`;
		if (failed.length) error = `${failed.length} couldn't be ${verb.toLowerCase()}: ${failed[0].reason}`;
		await load(false);
		bulkBusy = false;
	}

	// No follow-up note here; add one later from the action's page.
	const completeSelected = () =>
		bulk('Completed', selectedShown.filter((a) => a.Status === 'Open'), (id) => actionsApi.complete(id));
	const reopenSelected = () =>
		bulk('Reopened', selectedShown.filter((a) => a.Status === 'Completed'), (id) => actionsApi.reopen(id));
	async function deleteSelected() {
		const n = selectedShown.length;
		const yes = await ask({
			title: `Delete ${n} ${n === 1 ? 'action' : 'actions'}?`,
			body: `Permanently delete ${n} ${n === 1 ? 'action' : 'actions'}? This cannot be undone.`,
			confirm: 'Delete',
			cancel: 'Keep them',
			danger: true
		});
		if (!yes) return;
		bulk('Deleted', selectedShown, (id) => actionsApi.delete(id));
	}

	async function load(showSpinner = true) {
		loading = showSpinner;
		error = '';
		try {
			const [nodes, openActions, completedActions] = await Promise.all([
				// Active nodes only — archived nodes' actions drop out with them.
				knowledgeNodesApi.getAll(),
				actionsApi.getAllOpen(),
				actionsApi.getAllCompleted()
			]);
			nodesById = new Map(nodes.map((node) => [node.Id, node]));
			allActions = [...openActions, ...completedActions];
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load actions.';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	let collapsed = $state<Record<number, boolean>>({});

	const cursor = new RowCursor();
	let filterBar: FilterBar | undefined = $state();
	// Open is the landing filter, so "Clear" (and Esc) only light up past that.
	const filtering = $derived(search.trim() !== '' || filters.node !== ANY || filters.status !== 'Open');
	function clearFilters() {
		filterBar?.clear();
		filters.status = 'Open';
	}
	useKeys(() => [
		{ key: 'F2', label: 'New action', run: () => goto('/actions/new') },
		...cursor.keys('Open action', { checkable: true }),
		{ key: 'Esc', label: 'Clear filters', run: clearFilters, disabled: !filtering }
	]);

	const openCount = $derived(knownActions.filter((a) => a.Status === 'Open').length);
</script>

<Desk>
	<div class="desk-col" style="--basis:900px; --grow:3">
		<Window title="Actions">
			{#snippet status()}{openCount} open · {knownActions.length - openCount} closed{#if bulkNotice}
					· {bulkNotice}{/if}{/snippet}
			{#snippet statusEnd()}grouped by knowledge node{/snippet}
			<div class="win-head">
				<h1>Actions</h1>
				<span class="end"><Button variant="default" href="/actions/new">New action</Button></span>
			</div>

			{#if error}<p class="problem inset">{error}</p>{/if}

			{#if loading}
				<Loading label="Loading actions…" />
			{:else if knownActions.length === 0}
				<p class="empty">No actions yet.</p>
			{:else}
				<FilterBar
					bind:this={filterBar}
					bind:search
					bind:values={filters}
					selects={filterSelects}
					placeholder="Search action text…"
					searchLabel="Search actions"
					shown={visibleActions.length}
					total={knownActions.length}
					itemLabel="actions"
				/>
				<BulkBar
					count={selectedShown.length}
					shown={visibleActions.length}
					itemLabel="actions"
					busy={bulkBusy}
					onselectall={() => visibleActions.forEach((a) => selected.add(a.Id))}
					onclear={() => selected.clear()}
				>
					<button
						type="button"
						onclick={completeSelected}
						disabled={bulkBusy || !selectedShown.some((a) => a.Status === 'Open')}>Mark complete</button
					>
					<button
						type="button"
						onclick={reopenSelected}
						disabled={bulkBusy || !selectedShown.some((a) => a.Status === 'Completed')}>Reopen</button
					>
					<button type="button" class="danger" onclick={deleteSelected} disabled={bulkBusy}>Delete</button>
				</BulkBar>
				<div class="groups" {@attach cursor.attach}>
					{#each groups as group (group.node.Id)}
						<section>
							<GroupBar
								title={group.node.Title}
								href="/nodes/{group.node.Id}"
								count={group.actions.length}
								bind:collapsed={collapsed[group.node.Id]}
							/>
							{#if !collapsed[group.node.Id]}<ActionTable actions={group.actions} {selected} />{/if}
						</section>
					{:else}
						<p class="empty">No actions match these filters.</p>
					{/each}
				</div>
			{/if}
		</Window>
	</div>

	<div class="desk-col" style="--basis:280px; --grow:0">
		<Window title="Status">
			<div class="legend">
				<span><Pill status="open">Open</Pill> still to do</span>
				<span><Pill status="closed">Closed</Pill> done</span>
				<p>Actions belong to a Knowledge Node. The list groups them by node; ▾ folds a group.</p>
			</div>
		</Window>
	</div>
</Desk>

<style>
	.inset {
		margin: 0 14px 12px;
	}
	.groups {
		border-top: var(--line);
	}
	.legend {
		padding: 14px 16px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		font-family: var(--font-ui);
		font-size: 16px;
	}
	.legend span {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.legend p {
		margin: 0;
		padding-top: 10px;
		border-top: var(--line-dotted);
		font-family: var(--font-read);
		font-size: 12px;
		line-height: 1.5;
	}
</style>
