<script lang="ts">
	import { onMount } from 'svelte';
	import { tagsApi } from '$lib/api/tags';
	import type { Tag, TagListItem } from '$lib/types/api';
	import { auth } from '$lib/stores/auth.svelte';
	import { DemoForbiddenError } from '$lib/api/client';
	import SortHeader from '$lib/classic/components/SortHeader.svelte';
	import { ariaSort, sortRows, type SortState } from '$lib/utils/tableSort';

	let tags = $state<TagListItem[]>([]);
	let sort = $state<SortState>({ key: 'name', dir: 'asc' });
	const rows = $derived(
		sortRows(tags, sort, (tag, key) => (key === 'used' ? tag.UsageCount : tag.Name))
	);
	let loading = $state(true);
	let error = $state('');

	let newTagName = $state('');
	let creating = $state(false);

	let editingId = $state<number | null>(null);
	let editingName = $state('');

	async function load() {
		loading = true;
		error = '';
		try {
			tags = await tagsApi.getAll();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load tags.';
		} finally {
			loading = false;
		}
	}

	onMount(load);

	async function createTag(event: SubmitEvent) {
		event.preventDefault();
		if (!newTagName.trim()) return;
		creating = true;
		error = '';
		try {
			await tagsApi.create(newTagName.trim());
			newTagName = '';
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create tag.';
		} finally {
			creating = false;
		}
	}

	function startEdit(tag: Tag) {
		editingId = tag.TagId;
		editingName = tag.Name;
	}

	async function saveEdit(id: number) {
		try {
			await tagsApi.update(id, editingName);
			editingId = null;
			await load();
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to rename tag.';
		}
	}

	async function deleteTag(id: number) {
		if (!confirm('Delete this tag? It will be removed from any entries using it.')) return;
		try {
			await tagsApi.delete(id);
			await load();
		} catch (err) {
			error =
				err instanceof DemoForbiddenError
					? err.message
					: err instanceof Error
						? err.message
						: 'Failed to delete tag.';
		}
	}
</script>

<div class="container">
	<h1>Tags</h1>

	{#if error}
		<div class="error-banner">{error}</div>
	{/if}

	<form class="card row" onsubmit={createTag}>
		<input type="text" placeholder="New tag name" bind:value={newTagName} />
		<button type="submit" class="primary" disabled={creating}>Add</button>
	</form>

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if tags.length === 0}
		<div class="empty-state">No tags yet.</div>
	{:else}
		<div class="card">
			<table class="tag-table">
				<thead>
					<tr>
						<th aria-sort={ariaSort(sort, 'name')}>
							<SortHeader label="Name" sortKey="name" bind:sort />
						</th>
						<th class="col-used" aria-sort={ariaSort(sort, 'used')}>
							<SortHeader label="Used in" sortKey="used" dir="desc" align="right" bind:sort />
						</th>
						<th class="col-actions"><span class="visually-hidden">Actions</span></th>
					</tr>
				</thead>
				<tbody>
					{#each rows as tag (tag.TagId)}
						<tr>
							{#if editingId === tag.TagId}
								<td colspan="2">
									<input type="text" bind:value={editingName} style="max-width: 220px;" />
								</td>
								<td class="col-actions">
									<div class="row">
										<button onclick={() => saveEdit(tag.TagId)}>Save</button>
										<button onclick={() => (editingId = null)}>Cancel</button>
									</div>
								</td>
							{:else}
								<td><span class="tag-pill">{tag.Name}</span></td>
								<td class="col-used muted"
									>{tag.UsageCount} {tag.UsageCount === 1 ? 'log' : 'logs'}</td
								>
								<td class="col-actions">
									<div class="row">
										<button onclick={() => startEdit(tag)} disabled={auth.isDemo}>Rename</button>
										<button
											class="danger"
											onclick={() => deleteTag(tag.TagId)}
											disabled={auth.isDemo}>Delete</button
										>
									</div>
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if auth.isDemo}
			<p class="muted">Renaming and deleting are disabled in demo mode.</p>
		{/if}
	{/if}
</div>

<style>
	.tag-table {
		width: 100%;
		border-collapse: collapse;
	}
	.tag-table th {
		text-align: left;
		font-size: 0.8rem;
		color: var(--text-muted);
		font-weight: 600;
		/* No padding: the SortHeader button inside fills the cell and carries it. */
		padding: 0;
		border-bottom: 1px solid var(--border);
	}
	.tag-table td {
		padding: 0.5rem 0.75rem;
		border-bottom: 1px solid var(--border);
		vertical-align: middle;
	}
	.tag-table tbody tr:last-child td {
		border-bottom: none;
	}
	.col-used {
		width: 1%;
		white-space: nowrap;
		text-align: right;
	}
	.col-actions {
		width: 1%;
		white-space: nowrap;
	}
	.col-actions .row {
		justify-content: flex-end;
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
