<!--
	A row of joined toggle buttons where exactly one is on (inverted): range tabs
	like 7 days · 30 days · 90 days · Year · All. Arrow keys move between them
	while one has focus.
-->
<script lang="ts" generics="V extends string | number">
	interface Props {
		/** An option can be off (greyed, skipped by the arrow keys). */
		options: { value: V; label: string; disabled?: boolean }[];
		value: V;
		label: string;
		onchange?: (value: V) => void;
	}

	let { options, value = $bindable(), label, onchange }: Props = $props();

	function pick(next: V) {
		value = next;
		onchange?.(next);
	}

	function onkeydown(event: KeyboardEvent) {
		const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
		if (!step) return;
		event.preventDefault();
		const live = options.filter((o) => !o.disabled);
		if (live.length === 0) return;
		const at = live.findIndex((o) => o.value === value);
		const next = live[(at + step + live.length) % live.length];
		pick(next.value);
		(event.currentTarget as HTMLElement)
			.querySelector<HTMLButtonElement>(`[data-value="${CSS.escape(String(next.value))}"]`)
			?.focus();
	}
</script>

<div class="segmented" role="toolbar" tabindex="-1" aria-label={label} {onkeydown}>
	{#each options as option (option.value)}
		<button
			type="button"
			data-value={option.value}
			aria-pressed={option.value === value}
			tabindex={option.value === value ? 0 : -1}
			disabled={option.disabled}
			onclick={() => pick(option.value)}>{option.label}</button
		>
	{/each}
</div>

<style>
	.segmented {
		display: inline-flex;
		padding-left: 2px;
	}
	button {
		margin-left: -2px;
		padding: 1px 10px;
		border: var(--line);
		border-radius: 0;
		box-shadow: none;
		background: var(--paper);
		font-size: var(--text-label);
		font-weight: 400;
	}
	button:active:not(:disabled) {
		transform: none;
	}
	button[aria-pressed='true'],
	button[aria-pressed='true']:hover {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
</style>
