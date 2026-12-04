<!--
	The New Log window (board "New Log"), shared by /logs/new (pick a node) and
	/nodes/[id]/logs/new (node fixed). Fields sit in a label column: Node, Title,
	then the editor and tags; the action row is under a solid rule.

	Keys while it's open: F2 Save log (works while typing), Esc Cancel. Cancel asks
	first if anything has been written, so Esc never loses a draft by accident.
	"Save and add another" keeps the node and clears the rest.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import TiptapEditor from './TiptapEditor.svelte';
	import TagPicker from './TagPicker.svelte';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { domainsApi } from '$lib/api/domains';
	import { logEntriesApi } from '$lib/api/logEntries';
	import { uploadImage } from '$lib/api/images';
	import type { Domain, KnowledgeNode } from '$lib/types/api';
	import { Button, Loading, Window, ask, toast, useKeys } from '$lib/wb';

	let { fixedNodeId }: { fixedNodeId?: number } = $props();

	let nodes = $state<KnowledgeNode[]>([]);
	let domains = $state<Domain[]>([]);
	let loading = $state(true);

	// svelte-ignore state_referenced_locally (the fixed node only seeds the picker)
	let nodeId = $state<number | ''>(fixedNodeId ?? '');
	let title = $state('');
	let content = $state('');
	let tagIds = $state<number[]>([]);
	let saving = $state(false);
	let error = $state('');
	/** Bumped to remount the editor empty after "Save and add another". */
	let draft = $state(0);

	const node = $derived(nodes.find((n) => n.Id === nodeId) ?? null);
	const domainOf = (n: KnowledgeNode | null) => (n ? domains.find((d) => d.DomainId === n.DomainId) : undefined);
	const dirty = $derived(title.trim() !== '' || content.trim() !== '' || tagIds.length > 0);

	// The picker groups nodes under their domains, alphabetically.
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
			// A fixed node that's archived isn't in getAll(); fetch it on its own.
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
		if (!content.trim()) {
			error = 'Write something in the entry first.';
			return;
		}
		saving = true;
		error = '';
		try {
			await logEntriesApi.create({ NodeId: nodeId, Title: title || undefined, Content: content, TagIds: tagIds });
			if (another) {
				toast.show(`Saved to ${node?.Title ?? 'the node'}`);
				title = '';
				content = '';
				tagIds = [];
				draft++;
			} else {
				goto(`/nodes/${nodeId}`);
			}
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create log entry.';
		} finally {
			saving = false;
		}
	}

	async function cancel() {
		if (dirty) {
			const yes = await ask({
				title: 'Discard this entry?',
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
		{ key: 'F2', label: 'Save log', run: () => save(), disabled: saving },
		{ key: 'Tab', display: 'Tab', label: 'Next field' },
		{ key: 'Esc', label: 'Cancel', run: cancel }
	]);
</script>

<Window title="New Log">
	{#snippet status()}{node ? `${domainOf(node)?.DomainName ?? 'Domain'} / ${node.Title}` : 'No node picked'}{/snippet}
	{#snippet statusEnd()}Saved to the server only when you save{/snippet}
	<form
		class="log-form"
		onsubmit={(e) => {
			e.preventDefault();
			save();
		}}
	>
		{#if loading}
			<Loading rows={0} />
		{:else if nodes.length === 0}
			<p class="hint">No knowledge nodes yet. Create one before adding a log entry.</p>
		{:else}
			<div class="grid">
				<label for="log-node">Node</label>
				<div class="node-row">
					{#if fixedNodeId}
						<a href="/nodes/{fixedNodeId}" class="fixed">{node?.Title ?? `Node ${fixedNodeId}`}</a>
					{:else}
						<select id="log-node" bind:value={nodeId} required>
							<option value="" disabled>Pick a knowledge node…</option>
							{#each groups as group (group.label)}
								<optgroup label={group.label}>
									{#each group.nodes as n (n.Id)}<option value={n.Id}>{n.Title}</option>{/each}
								</optgroup>
							{/each}
						</select>
					{/if}
					{#if node}
						<span class="where">in {domainOf(node)?.DomainName ?? 'its domain'} · {node.NodeType} · {node.Status}</span>
					{/if}
				</div>

				<label for="log-title">Title</label>
				<input id="log-title" type="text" bind:value={title} placeholder="Optional: untitled logs get a comic-book title" />
			</div>

			<div class="block">
				<span class="label">Entry</span>
				{#key draft}
					<TiptapEditor bind:value={content} onImageUpload={uploadImage} />
				{/key}
			</div>

			<div class="block">
				<span class="label">Tags</span>
				{#key draft}<TagPicker bind:selectedIds={tagIds} />{/key}
			</div>
		{/if}

		{#if error}<p class="problem">{error}</p>{/if}

		<div class="actions">
			<Button onclick={cancel}>Cancel</Button>
			<Button onclick={() => save(true)} disabled={saving || loading}>Save and add another</Button>
			<Button type="submit" variant="default" disabled={saving || loading}>{saving ? 'Saving…' : 'Save log'}</Button>
		</div>
	</form>
</Window>

<style>
	.log-form {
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
	.grid label,
	.label {
		margin: 0;
		font-family: var(--font-ui);
		font-size: 16px;
		letter-spacing: 0.04em;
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
	.block {
		display: flex;
		flex-direction: column;
		gap: 8px;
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
