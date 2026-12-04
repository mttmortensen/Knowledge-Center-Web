<!--
	The New Action window, shared by /actions/new (pick a node) and
	/nodes/[id]/actions/new (node fixed). Same shape as LogForm: label column,
	action row under a solid rule, F2 Save (works while typing), Esc Cancel, and
	"Save and add another" keeps the node so you can jot down several in a row.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { domainsApi } from '$lib/api/domains';
	import { actionsApi } from '$lib/api/actions';
	import type { Domain, KnowledgeNode } from '$lib/types/api';
	import { Button, Loading, Window, ask, toast, useKeys } from '$lib/wb';

	let { fixedNodeId }: { fixedNodeId?: number } = $props();

	let nodes = $state<KnowledgeNode[]>([]);
	let domains = $state<Domain[]>([]);
	let loading = $state(true);

	// svelte-ignore state_referenced_locally (the fixed node only seeds the picker)
	let nodeId = $state<number | ''>(fixedNodeId ?? '');
	let actionText = $state('');
	let saving = $state(false);
	let error = $state('');
	let textField: HTMLTextAreaElement | undefined = $state();

	const node = $derived(nodes.find((n) => n.Id === nodeId) ?? null);
	const domainOf = (n: KnowledgeNode | null) => (n ? domains.find((d) => d.DomainId === n.DomainId) : undefined);

	const groups = $derived(
		[...new Set(nodes.map((n) => n.DomainId))]
			.map((id) => ({
				label: domains.find((d) => d.DomainId === id)?.DomainName ?? `Domain ${id}`,
				nodes: nodes.filter((n) => n.DomainId === id).sort((a, b) => a.Title.localeCompare(b.Title))
			}))
			.sort((a, b) => a.label.localeCompare(b.label))
	);

	onMount(async () => {
		try {
			const [n, d] = await Promise.all([knowledgeNodesApi.getAll(), domainsApi.getAll().catch(() => [])]);
			nodes = n;
			domains = d;
			if (fixedNodeId && !n.some((x) => x.Id === fixedNodeId)) {
				const one = await knowledgeNodesApi.getById(fixedNodeId).catch(() => null);
				if (one) nodes = [...n, one];
			}
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load knowledge nodes.';
		} finally {
			loading = false;
		}
	});

	async function save(another = false) {
		if (!nodeId) {
			error = 'Pick a knowledge node.';
			return;
		}
		if (!actionText.trim()) {
			error = 'Write the action first.';
			return;
		}
		saving = true;
		error = '';
		try {
			await actionsApi.create({ KnowledgeNodeId: nodeId, ActionText: actionText });
			if (another) {
				toast.show(`Added to ${node?.Title ?? 'the node'}`);
				actionText = '';
				await tick();
				textField?.focus();
			} else {
				goto(`/nodes/${nodeId}`);
			}
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create action.';
		} finally {
			saving = false;
		}
	}

	async function cancel() {
		if (actionText.trim()) {
			const yes = await ask({
				title: 'Discard this action?',
				body: 'What you have written here is not saved.',
				confirm: 'Discard',
				cancel: 'Keep writing',
				danger: true
			});
			if (!yes) return;
		}
		if (fixedNodeId) goto(`/nodes/${fixedNodeId}`);
		else history.back();
	}

	useKeys(() => [
		{ key: 'F2', label: 'Save action', run: () => save(), disabled: saving },
		{ key: 'Esc', label: 'Cancel', run: cancel }
	]);
</script>

<Window title="New Action">
	{#snippet status()}{node ? `${domainOf(node)?.DomainName ?? 'Domain'} / ${node.Title}` : 'No node picked'}{/snippet}
	<form
		class="action-form"
		onsubmit={(e) => {
			e.preventDefault();
			save();
		}}
	>
		{#if loading}
			<Loading rows={0} />
		{:else if nodes.length === 0}
			<p class="hint">No knowledge nodes yet. Create one before adding an action.</p>
		{:else}
			<div class="grid">
				<label for="action-node">Node</label>
				<div class="node-row">
					{#if fixedNodeId}
						<a href="/nodes/{fixedNodeId}" class="fixed">{node?.Title ?? `Node ${fixedNodeId}`}</a>
					{:else}
						<select id="action-node" bind:value={nodeId} required>
							<option value="" disabled>Pick a knowledge node…</option>
							{#each groups as group (group.label)}
								<optgroup label={group.label}>
									{#each group.nodes as n (n.Id)}<option value={n.Id}>{n.Title}</option>{/each}
								</optgroup>
							{/each}
						</select>
					{/if}
					{#if node}<span class="where">in {domainOf(node)?.DomainName ?? 'its domain'}</span>{/if}
				</div>

				<label for="action-text">Action</label>
				<!-- svelte-ignore a11y_autofocus -->
				<textarea
					id="action-text"
					rows="3"
					bind:this={textField}
					bind:value={actionText}
					placeholder="Something to do next, e.g. Build a small demo"
					autofocus={!!fixedNodeId}
				></textarea>
			</div>
		{/if}

		{#if error}<p class="problem">{error}</p>{/if}

		<div class="actions">
			<Button onclick={cancel}>Cancel</Button>
			<Button onclick={() => save(true)} disabled={saving || loading}>Save and add another</Button>
			<Button type="submit" variant="default" disabled={saving || loading}>{saving ? 'Saving…' : 'Save action'}</Button>
		</div>
	</form>
</Window>

<style>
	.action-form {
		padding: 22px 26px;
		display: flex;
		flex-direction: column;
		gap: 18px;
	}
	.grid {
		display: grid;
		grid-template-columns: 96px minmax(0, 1fr);
		gap: 14px;
		align-items: center;
	}
	.grid label {
		margin: 0;
	}
	.grid label[for='action-text'] {
		align-self: start;
		padding-top: 8px;
	}
	.node-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
	}
	.node-row select {
		width: auto;
		min-width: 320px;
		max-width: 100%;
	}
	.fixed {
		font-family: var(--font-ui);
		font-size: 18px;
		font-weight: 600;
	}
	.where {
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: 14px;
		padding-top: 16px;
		border-top: var(--line);
	}
	@media (max-width: 560px) {
		.grid {
			grid-template-columns: 1fr;
			gap: 6px;
		}
		.node-row select {
			min-width: 0;
			width: 100%;
		}
	}
</style>
