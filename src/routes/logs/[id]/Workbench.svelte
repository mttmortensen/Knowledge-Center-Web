<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import TiptapEditor from '$lib/components/TiptapEditor.svelte';
	import TagPicker from '$lib/components/TagPicker.svelte';
	import NodeSelect from '$lib/components/NodeSelect.svelte';
	import MetaPanel, { type MetaRow } from '$lib/components/MetaPanel.svelte';
	import { logEntriesApi } from '$lib/api/logEntries';
	import { loadParentContext, type ParentContext } from '$lib/api/parents';
	import { uploadImage } from '$lib/api/images';
	import type { LogEntry } from '$lib/types/api';
	import { auth } from '$lib/stores/auth.svelte';
	import { DemoForbiddenError } from '$lib/api/client';
	import { comicTitle, comicByline } from '$lib/utils/comicTitle';
	import { Button, Desk, Loading, Window, ask, useKeys } from '$lib/wb';

	const logId = $derived(Number(page.params.id));

	let entry = $state<LogEntry | null>(null);
	let parent = $state<ParentContext>({ node: null, domain: null });
	let loading = $state(true);
	let error = $state('');

	let editing = $state(false);
	let editTitle = $state('');
	let editContent = $state('');
	let editTagIds = $state<number[]>([]);
	let editNodeId = $state(0);
	let saving = $state(false);

	const metaRows: MetaRow[] = $derived.by(() => {
		if (!entry) return [];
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
				value: node?.Title ?? `Node ${entry.NodeId}`,
				href: `/nodes/${entry.NodeId}`
			},
			{
				label: 'Node type',
				value: node ? `${node.NodeType} · ${node.Status}` : null
			},
			{ label: 'Entry date', value: new Date(entry.EntryDate).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) },
			{
				label: 'Title',
				value: entry.Title ? null : 'Untitled — display name is generated'
			},
			{ label: 'Tags', pills: entry.Tags.map((t) => t.Name) },
			{ label: 'Log ID', value: `#${entry.LogId}` }
		];
	});

	async function load() {
		loading = true;
		error = '';
		try {
			entry = await logEntriesApi.getById(logId);
			editTitle = entry.Title ?? '';
			editContent = entry.Content;
			editTagIds = entry.Tags.map((t) => t.TagId);
			editNodeId = entry.NodeId;
			parent = await loadParentContext(entry.NodeId);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load log entry.';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function saveEdit() {
		if (!entry) return;
		saving = true;
		error = '';
		try {
			await logEntriesApi.update(logId, {
				Title: editTitle || undefined,
				Content: editContent
			});

			const currentTagIds = entry.Tags.map((t) => t.TagId);
			const toAdd = editTagIds.filter((id) => !currentTagIds.includes(id));
			const toRemove = currentTagIds.filter((id) => !editTagIds.includes(id));
			if (toAdd.length) await logEntriesApi.addTags(logId, toAdd);
			if (toRemove.length) await logEntriesApi.removeTags(logId, toRemove);

			if (editNodeId !== entry.NodeId) await logEntriesApi.move(logId, editNodeId);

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

	async function deleteEntry() {
		if (!entry) return;
		const yes = await ask({
			title: 'Delete this log entry?',
			body: 'It is removed from its knowledge node for good.',
			confirm: 'Delete',
			cancel: 'Keep it',
			danger: true
		});
		if (!yes) return;
		try {
			await logEntriesApi.delete(logId);
			goto(`/nodes/${entry.NodeId}`);
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to delete entry.';
		}
	}

	function startEdit() {
		if (!entry) return;
		editTitle = entry.Title ?? '';
		editContent = entry.Content;
		editTagIds = entry.Tags.map((t) => t.TagId);
		editNodeId = entry.NodeId;
		editing = true;
	}
	function cancelEdit() {
		if (!entry) return;
		editing = false;
		editContent = entry.Content;
		editNodeId = entry.NodeId;
	}

	useKeys(() =>
		editing
			? [
					{ key: 'F2', label: 'Save', run: saveEdit, disabled: saving },
					{ key: 'Esc', label: 'Cancel edit', run: cancelEdit }
				]
			: [
					{ key: 'F2', label: 'Edit', run: startEdit, disabled: !entry || auth.isDemo },
					{ key: 'Esc', label: 'Back', run: () => history.back() }
				]
	);
</script>

<Desk narrow>
	<div class="desk-col" style="--basis:760px">
		<Window
			title={entry
				? `${parent.domain?.DomainName ?? 'Domain'} / ${parent.node?.Title ?? 'Node'} / Log`
				: 'Log'}
		>
			{#snippet status()}{#if entry}<a href="/nodes/{entry.NodeId}">◂ {parent.node?.Title ?? 'Node'}</a>{/if}{/snippet}
			{#snippet statusEnd()}{#if entry}{new Date(entry.EntryDate).toLocaleDateString()}{/if}{/snippet}
			{#if loading}
				<Loading label="Loading the log…" />
			{:else if !entry}
				<p class="problem inset">{error || 'Log entry not found.'}</p>
			{:else}
				<div class="win-section">
					{#if editing}
						<label for="edit-title">Title</label>
						<input id="edit-title" type="text" placeholder="Optional: untitled logs get a comic-book title" bind:value={editTitle} />
					{:else}
						<h1>{entry.Title || comicTitle(entry.LogId)}</h1>
						{#if !entry.Title}<p class="byline">{comicByline(entry.LogId)}</p>{/if}
					{/if}
					{#if error}<p class="problem">{error}</p>{/if}

					<h2 class="section-cap">Details</h2>
					<MetaPanel rows={metaRows} columns={2} />

					<h2 class="section-cap">Entry</h2>
					<TiptapEditor bind:value={editContent} editable={editing} onImageUpload={uploadImage} />

					{#if editing}
						<div class="edit-grid">
							<label for="node">Knowledge node</label>
							<NodeSelect id="node" bind:value={editNodeId} current={parent.node} />
							<span class="label">Tags</span>
							<TagPicker bind:selectedIds={editTagIds} />
						</div>
						<div class="buttons end">
							<Button onclick={cancelEdit}>Cancel</Button>
							<Button variant="default" onclick={saveEdit} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
						</div>
					{:else}
						<div class="buttons">
							<Button onclick={startEdit} disabled={auth.isDemo}>Edit</Button>
							<Button variant="danger" onclick={deleteEntry} disabled={auth.isDemo}>Delete</Button>
						</div>
						{#if auth.isDemo}<p class="hint">Editing and deleting are disabled in demo mode.</p>{/if}
					{/if}
				</div>
			{/if}
		</Window>
	</div>
</Desk>

<style>
	.inset {
		margin: 14px;
	}
	h1 {
		margin: 0;
		font-size: 28px;
	}
	.byline {
		margin: -6px 0 0;
		font-family: var(--font-ui);
		font-size: 15px;
	}
	label,
	.label {
		margin: 0;
		font-family: var(--font-ui);
		font-size: 16px;
		letter-spacing: 0.04em;
	}
	.edit-grid {
		display: grid;
		grid-template-columns: 140px minmax(0, 1fr);
		gap: 14px;
		align-items: start;
		padding-top: 12px;
		border-top: var(--line-dotted);
	}
	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
	}
	.buttons.end {
		justify-content: flex-end;
		padding-top: 12px;
		border-top: var(--line);
	}
	@media (max-width: 560px) {
		.edit-grid {
			grid-template-columns: 1fr;
			gap: 6px;
		}
	}
</style>
