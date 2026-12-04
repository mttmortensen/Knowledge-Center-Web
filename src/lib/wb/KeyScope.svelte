<!--
	Renders nothing: registers a key scope for as long as it is mounted. Put it
	inside an {#if} to give a temporary surface (an open menu, a dialog) its own
	keys that hand the keyboard back to the page when it closes.

	  {#if open}<KeyScope keys={() => [{ key: 'Esc', label: 'Close', run: close }]} />{/if}
-->
<script lang="ts">
	import { useKeys, type KeyBinding } from './keys.svelte';

	let { keys }: { keys: () => KeyBinding[] } = $props();

	useKeys(() => keys());
</script>
