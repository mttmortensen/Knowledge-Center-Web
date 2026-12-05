<!--
	The app has two complete layouts, and the theme picks which one you get
	(Settings, or the theme button in either nav):

	  Workbench   WorkbenchShell.svelte + each route's Workbench.svelte
	              stylesheet: $lib/styles/app.css
	  Classic     ClassicShell.svelte + each route's Classic.svelte
	              stylesheet: $lib/classic/app.css

	Each layout's global stylesheet is imported as text (?inline) and only the
	active one is put in the page, so the two never style each other. Switching
	themes swaps the shell, the pages and the stylesheet together, on the spot.
-->
<script lang="ts">
	import workbenchCss from '$lib/styles/app.css?inline';
	import classicCss from '$lib/classic/app.css?inline';
	import { theme } from '$lib/stores/theme.svelte';
	import ClassicShell from './ClassicShell.svelte';
	import WorkbenchShell from './WorkbenchShell.svelte';

	let { children } = $props();

	const css = $derived(theme.layout === 'classic' ? classicCss : workbenchCss);
</script>

<svelte:head>
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own stylesheet, built in -->
	{@html `<style id="kc-layout-css">${css}</style>`}
</svelte:head>

{#if theme.layout === 'classic'}
	<ClassicShell>{@render children()}</ClassicShell>
{:else}
	<WorkbenchShell>{@render children()}</WorkbenchShell>
{/if}
