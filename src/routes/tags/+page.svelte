<script lang="ts">
	import { onMount } from 'svelte';
	import { tagsApi } from '$lib/api/tags';
	import type { Tag, TagListItem } from '$lib/types/api';
	import { auth } from '$lib/stores/auth.svelte';
	import { DemoForbiddenError } from '$lib/api/client';
	import { page } from '$app/state';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import { logEntriesApi } from '$lib/api/logEntries';
	import { learnApi } from '$lib/api/learn';
	import type { KnowledgeNode, LearnOpenQuestion, LogEntry } from '$lib/types/api';
	import FindWindow from '$lib/components/FindWindow.svelte';
	import { comicTitle } from '$lib/utils/comicTitle';
	import { Button, Desk, Loading, Window, ask, toast, type KeyBinding } from '$lib/wb';

	let tags = $state<TagListItem[]>([]);
	// For the "Tagged …" list and the Find window. Loaded beside the tags; a
	// failure only empties those, the tag cloud still works.
	let nodes = $state<KnowledgeNode[]>([]);
	let logs = $state<LogEntry[]>([]);
	let questions = $state<LearnOpenQuestion[]>([]);

	const alphabetical = $derived([...tags].sort((a, b) => a.Name.localeCompare(b.Name)));
	const maxUse = $derived(Math.max(1, ...tags.map((t) => t.UsageCount)));
	/** Cloud size: 14px for unused, up to 30px for the most used tag. */
	const sizeOf = (t: TagListItem) => Math.round(14 + (t.UsageCount / maxUse) * 16);

	// ?tag=<name> (e.g. from a log's tag) opens with that tag picked.
	let pickedId = $state<number | null>(null);
	const picked = $derived(tags.find((t) => t.TagId === pickedId) ?? null);
	const tagged = $derived(
		picked
			? logs
					.filter((l) => l.Tags.some((t) => t.TagId === picked.TagId))
					.sort((a, b) => new Date(b.EntryDate).getTime() - new Date(a.EntryDate).getTime())
			: []
	);
	const nodeTitle = $derived(new Map(nodes.map((n) => [n.Id, n.Title])));
	let newTagField: HTMLInputElement | undefined = $state();
	let find: FindWindow | undefined = $state();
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
			const wanted = page.url.searchParams.get('tag');
			if (pickedId === null && wanted) pickedId = tags.find((t) => t.Name === wanted)?.TagId ?? null;
			[nodes, logs, questions] = await Promise.all([
				knowledgeNodesApi.getAll().catch(() => []),
				logEntriesApi.getAll().catch(() => []),
				learnApi.getOpenQuestions().catch(() => [])
			]);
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
			const made = await tagsApi.create(newTagName.trim());
			toast.show(`Added tag ${made.Name}`);
			pickedId = made.TagId;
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
		const tag = tags.find((t) => t.TagId === id);
		const yes = await ask({
			title: `Delete the tag “${tag?.Name ?? ''}”?`,
			body: `It comes off ${tag?.UsageCount ?? 0} ${tag?.UsageCount === 1 ? 'log' : 'logs'}. The logs themselves stay.`,
			confirm: 'Delete',
			cancel: 'Keep it',
			danger: true
		});
		if (!yes) return;
		if (pickedId === id) pickedId = null;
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

	// The Find window's key scope is the live one, so the page's keys ride along.
	const pageKeys: KeyBinding[] = [
		{ key: 'F2', label: 'New tag', run: () => newTagField?.focus() },
		{ key: 'F3', label: 'Find', run: () => find?.focus() },
		{ key: 'Esc', label: 'Back', run: () => history.back() }
	];
</script>

<Desk>
	<div class="desk-col" style="--basis:520px">
		<Window title="Tags · {tags.length}">
			{#snippet status()}{tags.length} tags{#if auth.isDemo} · renaming and deleting are off in demo mode{/if}{/snippet}
			<div class="cloud-wrap">
				<h2 class="section-cap">All tags · size = how often used</h2>
				{#if error}<p class="problem">{error}</p>{/if}
				{#if loading}
					<Loading label="Loading tags…" />
				{:else if tags.length === 0}
					<p class="hint">No tags yet.</p>
				{:else}
					<div class="cloud">
						{#each alphabetical as tag (tag.TagId)}
							<button
								type="button"
								class="tag"
								class:on={tag.TagId === pickedId}
								aria-pressed={tag.TagId === pickedId}
								style:font-size="{sizeOf(tag)}px"
								onclick={() => {
									pickedId = pickedId === tag.TagId ? null : tag.TagId;
									editingId = null;
								}}>{tag.Name} <small>{tag.UsageCount}</small></button
							>
						{/each}
					</div>
				{/if}
				<form class="add" onsubmit={createTag}>
					<input type="text" placeholder="New tag name" aria-label="New tag name" bind:this={newTagField} bind:value={newTagName} />
					<Button type="submit" disabled={creating || !newTagName.trim()}>+ Add tag</Button>
				</form>
			</div>

			{#if picked}
				<div class="tagged">
					<div class="head">
						{#if editingId === picked.TagId}
							<form
								class="rename"
								onsubmit={(e) => {
									e.preventDefault();
									saveEdit(picked.TagId);
								}}
							>
								<input type="text" bind:value={editingName} aria-label="Tag name" />
								<Button small type="submit" variant="default">Save</Button>
								<Button small onclick={() => (editingId = null)}>Cancel</Button>
							</form>
						{:else}
							<span>Tagged “{picked.Name}” · {tagged.length} {tagged.length === 1 ? 'log' : 'logs'}</span>
							<span class="tools">
								<Button small onclick={() => startEdit(picked)} disabled={auth.isDemo}>Rename</Button>
								<Button small variant="danger" onclick={() => deleteTag(picked.TagId)} disabled={auth.isDemo}>Delete</Button>
							</span>
						{/if}
					</div>
					{#each tagged as l (l.LogId)}
						<a class="item" href="/logs/{l.LogId}">
							<span class="text">
								<span class="name">{l.Title || comicTitle(l.LogId)}</span>
								<small>{nodeTitle.get(l.NodeId) ?? 'Node'} · {new Date(l.EntryDate).toLocaleDateString()}</small>
							</span>
							<span>Log</span>
						</a>
					{:else}
						<p class="hint pad">No logs carry this tag yet.</p>
					{/each}
				</div>
			{/if}
		</Window>
	</div>

	<div class="desk-col" style="--basis:520px">
		<FindWindow
			bind:this={find}
			{nodes}
			{logs}
			{tags}
			{questions}
			keys={pageKeys}
			onpicktag={(t) => {
				pickedId = t.TagId;
				editingId = null;
			}}
		/>
	</div>
</Desk>

<style>
	.cloud-wrap {
		padding: 18px 20px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.cloud {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
	}
	.tag {
		padding: 0 10px;
		border-radius: var(--radius-pill);
		box-shadow: none;
		font-weight: 400;
		line-height: 1.4;
	}
	.tag small {
		font-size: 12px;
	}
	.tag.on,
	.tag.on:hover:not(:disabled) {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.add {
		display: flex;
		gap: 10px;
		padding-top: 14px;
		border-top: var(--line-dotted);
	}
	.add input {
		flex: 0 1 260px;
		min-width: 0;
	}
	.tagged {
		border-top: var(--line);
	}
	.head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 12px;
		padding: 6px 14px;
		background: var(--head);
		border-bottom: var(--line);
		font-family: var(--font-ui);
		font-size: var(--text-label);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.tools,
	.rename {
		margin-left: auto;
		display: flex;
		gap: 8px;
		text-transform: none;
		letter-spacing: 0;
	}
	.rename {
		margin-left: 0;
		flex: 1;
	}
	.rename input {
		flex: 1;
		padding-top: 2px;
		padding-bottom: 2px;
	}
	.item {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 60px;
		gap: 10px;
		align-items: center;
		min-height: var(--row-h);
		padding: 6px 14px;
		border-bottom: var(--line-dotted);
		color: var(--ink);
		font-family: var(--font-ui);
		text-decoration: none;
	}
	.item:last-child {
		border-bottom: 0;
	}
	.item:hover {
		background: var(--head);
		color: var(--ink);
	}
	.item > span:last-child {
		text-align: right;
	}
	.text {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.text small {
		font-size: 14px;
	}
	.pad {
		padding: 14px;
	}
</style>
