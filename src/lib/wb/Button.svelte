<!--
	Workbench button. The look lives in base.css (plain <button> and .btn share it),
	so this component only picks the classes and renders <a> when given an href.

	  variant  'normal'  paper, 2px shadow
	           'default' ink fill + second outline ring: the one action Enter does
	           'danger'  alarm: discard / delete only
	  small    compact size for toolbars and rows
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends Omit<HTMLButtonAttributes, 'class'> {
		variant?: 'normal' | 'default' | 'danger';
		small?: boolean;
		href?: string;
		class?: string;
		children: Snippet;
	}

	let {
		variant = 'normal',
		small = false,
		href,
		type = 'button',
		class: className = '',
		disabled,
		children,
		...rest
	}: Props = $props();

	const classes = $derived(
		[variant === 'default' && 'primary', variant === 'danger' && 'danger', small && 'small', className]
			.filter(Boolean)
			.join(' ')
	);
</script>

{#if href && !disabled}
	<a {href} class="btn {classes}">{@render children()}</a>
{:else}
	<button {type} class={classes} {disabled} {...rest}>{@render children()}</button>
{/if}
