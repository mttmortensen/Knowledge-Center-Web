<script lang="ts">
	import { tick } from 'svelte';
	import TagPicker from '$lib/components/TagPicker.svelte';
	import { logEntriesApi } from '$lib/api/logEntries';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { domainsApi } from '$lib/api/domains';
	import { renderMarkdown } from '$lib/learn/render';
	import type { Domain, KnowledgeNode, LogEntry } from '$lib/types/api';
	import { Button, Dialog } from '$lib/wb';

	// Turns one Learn entry into a Log under a knowledge node. The entry's
	// markdown (minus its ?? / @answers marker) becomes the log content as-is;
	// the dialog asks for a title, tags and the node. The node starts as the
	// session's, but any node can be picked: an entry is sometimes worth
	// keeping under a different one.

	let {
		nodeId,
		nodeTitle,
		oncreated
	}: {
		nodeId: number | null;
		nodeTitle: string | null;
		oncreated: (entryId: number, log: LogEntry) => void;
	} = $props();

	let isOpen = $state(false);
	let titleInput = $state<HTMLInputElement>();
	let entryId = $state(0);
	let content = $state('');
	let title = $state('');
	let tagIds = $state<number[]>([]);
	let pickedNodeId = $state('0');
	let nodes = $state<KnowledgeNode[]>([]);
	let domains = $state<Domain[]>([]);
	let saving = $state(false);
	let error = $state('');

	const targetNodeId = $derived(Number(pickedNodeId));

	const nodeGroups = $derived.by(() => {
		const byDomain = new Map<number, KnowledgeNode[]>();
		for (const node of nodes) byDomain.set(node.DomainId, [...(byDomain.get(node.DomainId) ?? []), node]);
		return [...byDomain.entries()]
			.map(([domainId, members]) => ({
				label: domains.find((d) => d.DomainId === domainId)?.DomainName ?? `Domain ${domainId}`,
				nodes: members.sort((a, b) => a.Title.localeCompare(b.Title))
			}))
			.sort((a, b) => a.label.localeCompare(b.label));
	});

	export async function open(id: number, body: string) {
		entryId = id;
		content = body;
		title = '';
		tagIds = [];
		pickedNodeId = String(nodeId ?? 0);
		error = '';
		isOpen = true;
		await tick();
		titleInput?.focus();

		if (nodes.length === 0) {
			try {
				const [allNodes, allDomains] = await Promise.all([knowledgeNodesApi.getAll(), domainsApi.getAll()]);
				nodes = allNodes.filter((n) => !n.IsArchived);
				domains = allDomains;
			} catch (err) {
				error = err instanceof Error ? err.message : 'Failed to load knowledge nodes.';
			}
		}
	}

	function close() {
		if (!saving) isOpen = false;
	}

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (!title.trim()) {
			error = 'Give the log a title.';
			titleInput?.focus();
			return;
		}
		if (!targetNodeId) {
			error = 'Pick a knowledge node to file the log under.';
			return;
		}
		saving = true;
		error = '';
		try {
			const log = await logEntriesApi.create({
				NodeId: targetNodeId,
				Title: title.trim(),
				Content: content,
				TagIds: tagIds
			});
			oncreated(entryId, log);
			isOpen = false;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create log entry.';
		} finally {
			saving = false;
		}
	}
</script>

<Dialog
	open={isOpen}
	title="Save entry #{entryId} as a log"
	onclose={close}
	width="620px"
	keys={[{ key: 'Tab', display: 'Tab', label: 'Next field' }]}
>
	<form id="log-from-entry" class="form" onsubmit={save}>
		<div class="grid">
			<label for="lfe-title">Title</label>
			<input id="lfe-title" type="text" maxlength="200" bind:this={titleInput} bind:value={title} />

			<label for="lfe-node">Knowledge node</label>
			<div class="node">
				<select id="lfe-node" bind:value={pickedNodeId}>
					<option value="0">Pick a knowledge node…</option>
					{#if nodeId !== null && nodes.length === 0}
						<!-- Until the list loads, the session's node is the only choice. -->
						<option value={String(nodeId)}>{nodeTitle ?? `Node ${nodeId}`}</option>
					{/if}
					{#each nodeGroups as group (group.label)}
						<optgroup label={group.label}>
							{#each group.nodes as node (node.Id)}
								<option value={String(node.Id)}>{node.Title}{node.Id === nodeId ? ' (this session)' : ''}</option>
							{/each}
						</optgroup>
					{/each}
				</select>
				<span class="hint">
					{#if nodeId === null}
						This session isn't linked to a knowledge node, so pick one for the log.
					{:else if targetNodeId !== nodeId && targetNodeId}
						Filed under a different node than the session's.
					{:else}
						Defaults to the node linked to this session · switch if needed
					{/if}
				</span>
			</div>

			<span class="label">Tags</span>
			<div>{#key entryId}<TagPicker bind:selectedIds={tagIds} />{/key}</div>
		</div>

		<div class="content">
			<span class="section-cap">Content</span>
			<div class="preview">{@html renderMarkdown(content)}</div>
		</div>

		{#if error}<p class="problem">{error}</p>{/if}
	</form>

	{#snippet actions()}
		<Button onclick={close} disabled={saving}>Cancel</Button>
		<Button type="submit" form="log-from-entry" variant="default" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
	{/snippet}
</Dialog>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.grid {
		display: grid;
		grid-template-columns: 140px minmax(0, 1fr);
		gap: 14px;
		align-items: center;
	}
	.grid label,
	.label {
		margin: 0;
		font-family: var(--font-ui);
		font-size: 16px;
	}
	.node {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
	}
	.node select {
		width: auto;
		min-width: 320px;
		max-width: 100%;
	}
	.content {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.preview {
		max-height: 14rem;
		overflow: auto;
		padding: 10px 14px;
		border: var(--line);
		background: var(--note);
		font-family: var(--font-read);
		font-size: 13px;
		line-height: 1.6;
		overflow-wrap: anywhere;
	}
	.preview :global(> :first-child) {
		margin-top: 0;
	}
	.preview :global(> :last-child) {
		margin-bottom: 0;
	}
	.preview :global(img) {
		max-width: 100%;
		max-height: 8rem;
	}
	.preview :global(pre) {
		overflow-x: auto;
	}
	@media (max-width: 560px) {
		.grid {
			grid-template-columns: 1fr;
			gap: 6px;
		}
		.node select {
			min-width: 0;
			width: 100%;
		}
	}
</style>
