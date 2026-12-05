<script lang="ts">
	import { page } from '$app/state';
	import { domainsApi } from '$lib/api/domains';
	import { knowledgeNodesApi } from '$lib/api/knowledgeNodes';
	import type { Domain } from '$lib/types/api';
	import DomainTable from '$lib/components/DomainTable.svelte';
	import { currentSeason } from '$lib/stores/season.svelte';
	import FilterBar from '$lib/components/FilterBar.svelte';
	import {
		ANY,
		ARCHIVED,
		displayStatus,
		matchesQuery,
		matchesStatus,
		optionsFrom,
		type FilterSelect
	} from '$lib/utils/tableFilter';
	import { onMount } from 'svelte';
	import { Button, Desk, Dialog, Loading, Pill, RowCursor, Window, toast, useKeys } from '$lib/wb';

	// /domains?archived=1 (the dashboard's Archived Domains card) opens on the
	// archived domains.
	const showArchived = $derived(page.url.searchParams.get('archived') === '1');

	let domains = $state<Domain[]>([]);
	let nodeCounts = $state<Map<number, number>>(new Map());
	let loading = $state(true);
	let error = $state('');

	let showCreate = $state(false);
	let name = $state('');
	let description = $state('');
	let status = $state('Active');
	let creating = $state(false);

	let search = $state('');
	let filters = $state<Record<string, string>>({ status: ANY });
	$effect(() => {
		filters.status = showArchived ? ARCHIVED : ANY;
	});

	const filterSelects = $derived<FilterSelect[]>([
		{
			key: 'status',
			label: 'Status',
			allLabel: 'All statuses',
			// "All statuses" leaves archived domains out; they only show under "Archived".
			options: optionsFrom(domains, (domain) => displayStatus(domain, domain.DomainStatus))
		}
	]);

	// What "x of y" counts against: archived domains only count while they're the ones shown.
	const domainPool = $derived(
		domains.filter((domain) => domain.IsArchived === (filters.status === ARCHIVED))
	);

	const visibleDomains = $derived(
		domains.filter(
			(domain) =>
				matchesQuery(search, domain.DomainName, domain.DomainDescription) &&
				matchesStatus(filters.status, domain, domain.DomainStatus)
		)
	);

	async function load() {
		loading = true;
		error = '';
		try {
			const [domainsResult, nodes] = await Promise.all([
				domainsApi.getAll(true),
				knowledgeNodesApi.getAll(true)
			]);
			domains = domainsResult;
			// An active domain counts its active nodes; an archived one the nodes
			// archived with it.
			const archivedDomains = new Set(
				domains.filter((domain) => domain.IsArchived).map((domain) => domain.DomainId)
			);
			const counts = new Map<number, number>();
			for (const node of nodes) {
				if (node.IsArchived !== archivedDomains.has(node.DomainId)) continue;
				counts.set(node.DomainId, (counts.get(node.DomainId) ?? 0) + 1);
			}
			nodeCounts = counts;
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to load domains.';
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		load();
		// Fills the table's "This season" column; without it the column stays hidden.
		currentSeason.ensure().catch(() => {});
	});

	async function createDomain(event: SubmitEvent) {
		event.preventDefault();
		creating = true;
		error = '';
		try {
			await domainsApi.create({
				DomainName: name,
				DomainDescription: description,
				DomainStatus: status
			});
			toast.show(`Created ${name}`);
			name = '';
			description = '';
			status = 'Active';
			showCreate = false;
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Failed to create domain.';
		} finally {
			creating = false;
		}
	}

	// Keyboard: F2 opens the New domain dialog, ↑↓ ⏎ walk and open the list, Esc
	// clears the filters when any are set.
	const cursor = new RowCursor();
	let filterBar: FilterBar | undefined = $state();
	const filtering = $derived(search.trim() !== '' || filters.status !== ANY);
	useKeys(() => [
		{ key: 'F2', label: 'New domain', run: () => (showCreate = true) },
		...cursor.keys('Open domain'),
		{ key: 'Esc', label: 'Clear filters', run: () => filterBar?.clear(), disabled: !filtering }
	]);
</script>

<Desk>
	<div class="desk-col" style="--basis:960px; --grow:3">
		<Window title={showArchived && filters.status === ARCHIVED ? 'Domains · Archived' : 'Domains'}>
			{#snippet status()}{loading ? 'Loading…' : `${visibleDomains.length} ${visibleDomains.length === 1 ? 'domain' : 'domains'}`}{/snippet}
			{#snippet statusEnd()}{#if currentSeason.season}“This season” comes from the active season’s lineup{/if}{/snippet}
			<div class="win-head">
				<h1>Domains</h1>
				<span class="end"><Button variant="default" onclick={() => (showCreate = true)}>New domain</Button></span>
			</div>

			{#if error}<p class="problem inset">{error}</p>{/if}

			{#if loading}
				<Loading label="Loading domains…" />
			{:else if domains.length === 0}
				<p class="empty">No domains yet. Create one to get started.</p>
			{:else}
				<FilterBar
					bind:this={filterBar}
					bind:search
					bind:values={filters}
					selects={filterSelects}
					placeholder="Search name or description…"
					searchLabel="Search domains"
					shown={visibleDomains.length}
					total={domainPool.length}
					itemLabel="domains"
				/>
				<div class="list" {@attach cursor.attach}>
					{#if visibleDomains.length === 0}
						<p class="empty">No domains match these filters.</p>
					{:else}
						<DomainTable domains={visibleDomains} {nodeCounts} />
					{/if}
				</div>
			{/if}
		</Window>
	</div>

	{#if currentSeason.season}
		<div class="desk-col" style="--basis:260px; --grow:0">
			<Window title="This season">
				<div class="legend">
					<span><Pill role="Focus">Focus</Pill> main attention</span>
					<span><Pill role="Passive">Passive</Pill> kept alive</span>
					<span><Pill role="Resting">Resting</Pill> not in the season</span>
					<a href="/seasons/{currentSeason.season.SeasonId}">{currentSeason.season.Name} ▸</a>
				</div>
			</Window>
		</div>
	{/if}
</Desk>

<Dialog open={showCreate} title="New domain" onclose={() => (showCreate = false)} width="520px">
	<form id="new-domain" class="form-stack" onsubmit={createDomain}>
		<div>
			<label for="name">Name</label>
			<!-- svelte-ignore a11y_autofocus -->
			<input id="name" type="text" bind:value={name} required autofocus />
		</div>
		<div>
			<label for="description">Description</label>
			<textarea id="description" rows="3" bind:value={description}></textarea>
		</div>
		<div>
			<label for="status">Status</label>
			<select id="status" bind:value={status}>
				<option>Active</option>
				<option>Inactive</option>
			</select>
		</div>
	</form>
	{#snippet actions()}
		<Button onclick={() => (showCreate = false)}>Cancel</Button>
		<Button type="submit" form="new-domain" variant="default" disabled={creating || !name.trim()}>
			{creating ? 'Creating…' : 'Create domain'}
		</Button>
	{/snippet}
</Dialog>

<style>
	.inset {
		margin: 0 14px 12px;
	}
	.list {
		border-top: var(--line);
	}
	.legend {
		padding: 14px 16px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		font-family: var(--font-ui);
		font-size: 15px;
	}
	.legend span {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.legend a {
		margin-top: 4px;
		padding-top: 10px;
		border-top: var(--line-dotted);
	}
</style>
