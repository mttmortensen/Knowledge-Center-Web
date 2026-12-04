<!--
	The "Details" block on a domain, node, log or action page: label / value pairs,
	labels in the caps label style, values in Pixelify. `columns={2}` splits the
	rows into two side-by-side lists (1st, 3rd… left; 2nd, 4th… right), which
	fold back to one below 760px.

	A row can be a link (`href`), a pill (`pill` with a variant or Pill status), or
	a run of tag pills (`pills`). Rows with no value are left out.
-->
<script lang="ts" module>
	export interface MetaRow {
		label: string;
		value?: string | null;
		href?: string;
		/** Draw the value as a pill: 'default' outline, or an action status. */
		pill?: 'default' | 'open' | 'completed';
		pills?: string[];
	}
</script>

<script lang="ts">
	import { Pill } from '$lib/wb';

	let { rows, columns = 1 }: { rows: MetaRow[]; columns?: 1 | 2 } = $props();

	const visible = $derived(
		rows.filter((row) => (row.pills?.length ?? 0) > 0 || (row.value != null && row.value !== ''))
	);
	// Rows are listed in reading order, left then right: even rows go in the left
	// list, odd rows in the right.
	const halves = $derived(
		columns === 2 ? [visible.filter((_, i) => i % 2 === 0), visible.filter((_, i) => i % 2 === 1)] : [visible]
	);
</script>

<div class="meta" class:two-up={columns === 2}>
	{#each halves as half, i (i)}
		<dl>
			{#each half as row (row.label)}
				<div class="pair">
					<dt class="cap">{row.label}</dt>
					<dd>
						{#if row.pills?.length}
							<span class="pill-row">
								{#each row.pills as pill (pill)}<Pill size="sm">{pill}</Pill>{/each}
							</span>
						{:else if row.href}
							<a href={row.href}>{row.value}</a>
						{:else if row.pill}
							<Pill size="sm" status={row.pill === 'completed' ? 'closed' : row.pill === 'open' ? 'open' : undefined}
								>{row.value}</Pill
							>
						{:else}
							{row.value}
						{/if}
					</dd>
				</div>
			{/each}
		</dl>
	{/each}
</div>

<style>
	.meta.two-up {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0 28px;
	}
	@media (max-width: 760px) {
		.meta.two-up {
			grid-template-columns: 1fr;
		}
	}
	dl {
		margin: 0;
	}
	.pair {
		display: grid;
		grid-template-columns: 150px minmax(0, 1fr);
		gap: 10px;
		align-items: baseline;
		padding: 4px 0;
	}
	dd {
		margin: 0;
		min-width: 0;
		font-family: var(--font-ui);
		font-size: 16px;
		overflow-wrap: anywhere;
	}
	.pill-row {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	@media (max-width: 520px) {
		.pair {
			grid-template-columns: 1fr;
			gap: 0;
		}
	}
</style>
