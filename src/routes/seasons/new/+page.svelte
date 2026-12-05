<!--
	This route has two layouts. The theme picks one (see $lib/stores/theme.svelte.ts):
	  Classic.svelte    the original layout
	  Workbench.svelte  the Workbench redesign
-->
<script lang="ts">
	import { theme } from '$lib/stores/theme.svelte';
	import Classic from './Classic.svelte';
	import Workbench from './Workbench.svelte';
</script>

{#if theme.layout === 'classic'}<Classic />{:else}<Workbench />{/if}
