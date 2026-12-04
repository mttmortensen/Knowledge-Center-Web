<!--
	Confidence 1–5 as the Get Info board draws it: − [▮▮▮▯▯] + 3/5, with a line
	saying what the level means. Each cell is a button too, so a click sets it.
	It's a real slider for assistive tech (role="slider" on the group, ←→ keys).
-->
<script lang="ts">
	let { value = $bindable(3), id }: { value?: number; id?: string } = $props();

	const MAX = 5;
	const MEANING = [
		'',
		"I've met it, not much more.",
		'I know the basics, with notes open.',
		'I can follow it, but not yet rebuild it from scratch.',
		'I can build with it on my own.',
		'I could teach it.'
	];

	const set = (n: number) => (value = Math.min(MAX, Math.max(1, n)));

	function onkeydown(event: KeyboardEvent) {
		const step: Record<string, number> = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 };
		if (event.key in step) {
			event.preventDefault();
			set(value + step[event.key]);
		} else if (event.key === 'Home' || event.key === 'End') {
			event.preventDefault();
			set(event.key === 'Home' ? 1 : MAX);
		}
	}
</script>

<div class="confidence">
	<div class="row">
		<button type="button" class="step small" aria-label="Less confident" onclick={() => set(value - 1)} disabled={value <= 1}
			>−</button
		>
		<div
			{id}
			class="cells"
			role="slider"
			tabindex="0"
			aria-label="Confidence"
			aria-valuemin={1}
			aria-valuemax={MAX}
			aria-valuenow={value}
			aria-valuetext="{value} of {MAX}: {MEANING[value]}"
			{onkeydown}
		>
			{#each { length: MAX } as _, i (i)}
				<button type="button" tabindex="-1" class="cell" class:on={i < value} aria-hidden="true" onclick={() => set(i + 1)}
				></button>
			{/each}
		</div>
		<button type="button" class="step small" aria-label="More confident" onclick={() => set(value + 1)} disabled={value >= MAX}
			>+</button
		>
		<b>{value}/{MAX}</b>
	</div>
	<span class="meaning">{MEANING[value]}</span>
</div>

<style>
	.confidence {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
		font-family: var(--font-ui);
	}
	.row b {
		font-size: 20px;
	}
	.step {
		width: 30px;
		padding-left: 0;
		padding-right: 0;
	}
	.cells {
		flex: 1;
		max-width: 260px;
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 3px;
		padding: 2px;
	}
	.cells:focus-visible {
		outline: var(--line);
		outline-offset: 2px;
	}
	.cell {
		height: 22px;
		padding: 0;
		border: var(--line);
		border-radius: 0;
		background: var(--paper);
		box-shadow: none;
	}
	.cell.on,
	.cell.on:hover:not(:disabled) {
		background: var(--sel-bg);
	}
	.cell:hover:not(:disabled) {
		background: var(--head);
	}
	.cell:active:not(:disabled) {
		transform: none;
	}
	.meaning {
		font-family: var(--font-read);
		font-size: 13px;
	}
</style>
