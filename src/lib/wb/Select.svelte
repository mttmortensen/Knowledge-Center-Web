<!--
	A Workbench select. It stays a native <select> (keyboard, screen readers and
	phones all work for free); base.css gives it the field colour, ink border, hard
	shadow and a pixel ▾. This wrapper adds the label and an options list.
-->
<script lang="ts" generics="V extends string | number">
	import type { HTMLSelectAttributes } from 'svelte/elements';

	interface Option {
		value: V;
		label: string;
		disabled?: boolean;
	}

	interface Props extends Omit<HTMLSelectAttributes, 'value'> {
		value: V | undefined;
		options: Option[];
		label?: string;
		/** First, empty choice, e.g. "Any domain". */
		placeholder?: string;
		inline?: boolean;
	}

	let {
		value = $bindable(),
		options,
		label,
		placeholder,
		inline = false,
		id,
		...rest
	}: Props = $props();

	const fallbackId = $props.id();
	const selectId = $derived(id ?? fallbackId);
</script>

<div class="select" class:inline>
	{#if label}<label for={selectId}>{label}</label>{/if}
	<select id={selectId} bind:value {...rest}>
		{#if placeholder !== undefined}<option value={undefined}>{placeholder}</option>{/if}
		{#each options as option (option.value)}
			<option value={option.value} disabled={option.disabled}>{option.label}</option>
		{/each}
	</select>
</div>

<style>
	.select.inline {
		display: inline-flex;
		align-items: center;
		gap: 10px;
	}
	.select.inline label {
		margin: 0;
	}
	.select.inline select {
		width: auto;
		min-width: 150px;
	}
</style>
