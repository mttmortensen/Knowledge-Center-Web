<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { actionsApi } from '$lib/api/actions';
	import { loadParentContext, type ParentContext } from '$lib/api/parents';
	import NodeSelect from '$lib/components/NodeSelect.svelte';
	import MetaPanel, { type MetaRow } from '$lib/components/MetaPanel.svelte';
	import type { ActionItem } from '$lib/types/api';
	import { auth } from '$lib/stores/auth.svelte';
	import { DemoForbiddenError } from '$lib/api/client';
	import { Button, Desk, Dialog, Loading, Pill, Window, ask, useKeys } from '$lib/wb';

	const actionId = $derived(Number(page.params.id));

	let action = $state<ActionItem | null>(null);
	let parent = $state<ParentContext>({ node: null, domain: null });
	let loading = $state(true);
	let error = $state('');

	let editing = $state(false);
	let editText = $state('');
	let editNodeId = $state(0);
	let saving = $state(false);

	// Closing asks for an optional follow-up first; a closed action's note
	// can be added, edited or cleared afterwards.
	let completing = $state(false);
	let editingFollowUp = $state(false);
	let followUpText = $state('');
	let savingFollowUp = $state(false);

	function statusLabel(status: string): string {
		return status === 'Completed' ? 'Closed' : status;
	}

	const metaRows: MetaRow[] = $derived.by(() => {
		if (!action) return [];
		const node = parent.node;
		const domain = parent.domain;
		return [
			{
				label: 'Domain',
				value: domain?.DomainName ?? (node ? `Domain ${node.DomainId}` : null),
				href: node ? `/domains/${node.DomainId}` : undefined
			},
			{
				label: 'Knowledge node',
				value: node?.Title ?? `Node ${action.KnowledgeNodeId}`,
				href: `/nodes/${action.KnowledgeNodeId}`
			},
			{
				label: 'Node type',
				value: node ? `${node.NodeType} · ${node.Status}` : null
			},
			{
				label: 'Status',
				value: statusLabel(action.Status),
				pill: action.Status === 'Open' ? 'open' : 'completed'
			},
			{ label: 'Created', value: new Date(action.CreatedAt).toLocaleDateString() },
			{
				label: 'Completed',
				value: action.CompletedAt ? new Date(action.CompletedAt).toLocaleDateString() : null
			},
			{ label: 'Action ID', value: `#${action.Id}` }
		];
	});

	async function load() {
		loading = true;
		error = '';
		try {
			action = await actionsApi.getById(actionId);
			editText = action.ActionText;
			editNodeId = action.KnowledgeNodeId;
			parent = await loadParentContext(action.KnowledgeNodeId);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load action.';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function saveEdit() {
		if (!action) return;
		saving = true;
		error = '';
		try {
			await actionsApi.update(actionId, { ActionText: editText });
			if (editNodeId !== action.KnowledgeNodeId) await actionsApi.move(actionId, editNodeId);
			editing = false;
			await load();
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to save changes.';
		} finally {
			saving = false;
		}
	}

	function startCompleting() {
		followUpText = '';
		completing = true;
	}

	async function complete() {
		if (!action) return;
		savingFollowUp = true;
		error = '';
		try {
			action = await actionsApi.complete(actionId, followUpText.trim());
			completing = false;
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to update status.';
		} finally {
			savingFollowUp = false;
		}
	}

	async function reopen() {
		if (!action) return;
		error = '';
		try {
			action = await actionsApi.reopen(actionId);
			editingFollowUp = false;
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to update status.';
		}
	}

	function startEditingFollowUp() {
		followUpText = action?.FollowUp ?? '';
		editingFollowUp = true;
	}

	async function saveFollowUp() {
		if (!action) return;
		savingFollowUp = true;
		error = '';
		try {
			action = await actionsApi.updateFollowUp(actionId, followUpText.trim());
			editingFollowUp = false;
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to save follow-up.';
		} finally {
			savingFollowUp = false;
		}
	}

	async function deleteAction() {
		if (!action) return;
		const yes = await ask({
			title: 'Delete this action?',
			body: 'It is removed from its knowledge node for good, follow-up and all.',
			confirm: 'Delete',
			cancel: 'Keep it',
			danger: true
		});
		if (!yes) return;
		try {
			await actionsApi.delete(actionId);
			goto(`/nodes/${action.KnowledgeNodeId}`);
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to delete action.';
		}
	}

	function startEdit() {
		if (!action) return;
		editText = action.ActionText;
		editNodeId = action.KnowledgeNodeId;
		editing = true;
	}

	useKeys(() => [
		{ key: 'F2', label: 'Edit', run: startEdit, disabled: !action || auth.isDemo },
		{
			key: 'F3',
			label: action?.Status === 'Open' ? 'Mark complete' : 'Reopen',
			run: () => (action?.Status === 'Open' ? startCompleting() : reopen()),
			disabled: !action || auth.isDemo
		},
		{ key: 'Esc', label: 'Back', run: () => history.back() }
	]);
</script>

<Desk narrow>
	<div class="desk-col" style="--basis:720px">
		<Window
			title={action ? `${parent.domain?.DomainName ?? 'Domain'} / ${parent.node?.Title ?? 'Node'} / Action` : 'Action'}
		>
			{#snippet status()}{#if action}<a href="/nodes/{action.KnowledgeNodeId}">◂ {parent.node?.Title ?? 'Node'}</a>{/if}{/snippet}
			{#if loading}
				<Loading label="Loading the action…" />
			{:else if !action}
				<p class="problem inset">{error || 'Action not found.'}</p>
			{:else}
				<div class="win-section">
					<div class="title-row">
						<h1>{action.ActionText}</h1>
						<Pill status={statusLabel(action.Status)} size="lg">{statusLabel(action.Status)}</Pill>
					</div>
					{#if error}<p class="problem">{error}</p>{/if}

					<h2 class="section-cap">Details</h2>
					<MetaPanel rows={metaRows} columns={2} />

					<div class="buttons">
						{#if action.Status === 'Open'}
							<Button variant="default" onclick={startCompleting} disabled={auth.isDemo}>Mark complete</Button>
						{:else}
							<Button onclick={reopen} disabled={auth.isDemo}>Reopen</Button>
						{/if}
						<Button onclick={startEdit} disabled={auth.isDemo}>Edit</Button>
						<Button variant="danger" onclick={deleteAction} disabled={auth.isDemo}>Delete</Button>
					</div>
					{#if auth.isDemo}<p class="hint">Editing and deleting are disabled in demo mode.</p>{/if}
				</div>

				<!-- The note survives a reopen, so it shows on open actions too, but the
				     API only lets a closed action's note change. -->
				{#if action.Status === 'Completed' || action.FollowUp}
					<div class="win-section">
						<h2 class="section-cap">Follow-up</h2>
						{#if editingFollowUp}
							<label for="edit-follow-up" class="sr-only">Follow-up</label>
							<textarea
								id="edit-follow-up"
								rows="4"
								maxlength="2000"
								placeholder="What happened after?"
								bind:value={followUpText}
							></textarea>
							<p class="hint">Leave it blank to remove the follow-up.</p>
							<div class="buttons">
								<Button onclick={() => (editingFollowUp = false)}>Cancel</Button>
								<Button variant="default" onclick={saveFollowUp} disabled={savingFollowUp}
									>{savingFollowUp ? 'Saving…' : 'Save'}</Button
								>
							</div>
						{:else}
							{#if action.FollowUp}
								<p class="callout follow-up">{action.FollowUp}</p>
							{:else}
								<p class="hint">No follow-up yet.</p>
							{/if}
							{#if action.Status === 'Completed'}
								<div class="buttons">
									<Button onclick={startEditingFollowUp} disabled={auth.isDemo}
										>{action.FollowUp ? 'Edit follow-up' : 'Add follow-up'}</Button
									>
								</div>
							{:else}
								<p class="hint">Close the action again to change its follow-up.</p>
							{/if}
						{/if}
					</div>
				{/if}
			{/if}
		</Window>
	</div>
</Desk>

<Dialog open={completing} title="Close this action" escLabel="Keep it open" onclose={() => (completing = false)} width="520px">
	<div class="form-stack">
		<p class="quote">{action?.ActionText}</p>
		<div>
			<label for="complete-follow-up">Follow-up (optional)</label>
			<textarea
				id="complete-follow-up"
				rows="4"
				maxlength="2000"
				placeholder="What happened after?"
				bind:value={followUpText}
			></textarea>
		</div>
	</div>
	{#snippet actions()}
		<Button onclick={() => (completing = false)}>Keep it open</Button>
		<Button variant="default" onclick={complete} disabled={savingFollowUp}>{savingFollowUp ? 'Closing…' : 'Close action'}</Button>
	{/snippet}
</Dialog>

<Dialog open={editing} title="Edit action" onclose={() => (editing = false)} width="560px">
	<div class="form-stack">
		<div>
			<label for="edit-text">Action</label>
			<textarea id="edit-text" rows="3" bind:value={editText}></textarea>
		</div>
		<div>
			<label for="edit-node">Knowledge node</label>
			<NodeSelect id="edit-node" bind:value={editNodeId} current={parent.node} />
		</div>
	</div>
	{#snippet actions()}
		<Button onclick={() => (editing = false)}>Cancel</Button>
		<Button variant="default" onclick={saveEdit} disabled={saving || !editText.trim()}>{saving ? 'Saving…' : 'Save'}</Button>
	{/snippet}
</Dialog>

<style>
	.inset {
		margin: 14px;
	}
	.title-row {
		display: flex;
		align-items: flex-start;
		gap: 14px;
	}
	.title-row h1 {
		flex: 1;
		margin: 0;
		font-size: 26px;
		line-height: 1.2;
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}
	.follow-up {
		margin: 0;
		white-space: pre-wrap;
	}
	.quote {
		margin: 0;
		padding: 8px 12px;
		border: var(--line-dotted);
		font-family: var(--font-ui);
		font-size: 17px;
	}
</style>
