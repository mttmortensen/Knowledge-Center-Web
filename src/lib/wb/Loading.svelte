<!--
	Loading (board "Motion · Loading"): a block chases along a ten-cell track,
	with placeholder rows marching under it so the window keeps roughly the
	shape it's about to have. `rows={0}` for a one-line spot (a form, a side window).
-->
<script lang="ts">
	let { label = 'Loading…', rows = 3 }: { label?: string; rows?: number } = $props();
</script>

<div class="loading" role="status" aria-live="polite">
	<div class="line">
		<span class="track" aria-hidden="true"><span class="wb-chase-block"></span></span>
		<span>{label}</span>
	</div>
	{#each { length: rows }, i (i)}
		<span class="ph fill-hatch-soft" style:width="{[92, 78, 64, 85, 70][i % 5]}%" aria-hidden="true"></span>
	{/each}
</div>

<style>
	.loading {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 18px 14px;
		font-family: var(--font-ui);
		font-size: 16px;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.track {
		position: relative;
		flex: none;
		width: 104px;
		height: 14px;
		padding: 0;
		border: var(--line);
		background: var(--paper);
		overflow: hidden;
	}
	.wb-chase-block {
		position: absolute;
		top: 0;
		left: 0;
		width: 10%;
		height: 100%;
		background: var(--ink);
		animation: wb-chase var(--t-loop) steps(10) infinite;
	}
	.ph {
		display: block;
		height: 12px;
		border: 2px solid var(--desk-dot);
		animation: wb-march calc(var(--t-loop) * 2) steps(5) infinite;
	}
</style>
