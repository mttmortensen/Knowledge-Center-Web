<script lang="ts">
	// New log on one node: the shared form with the node fixed.
	import { page } from '$app/state';
	import LogForm from '$lib/components/LogForm.svelte';
	import { Desk } from '$lib/wb';

	const nodeId = $derived(Number(page.params.id));
</script>

<Desk narrow>
	<div class="desk-col" style="--basis:760px">
		{#key nodeId}<LogForm fixedNodeId={nodeId} />{/key}
	</div>
</Desk>
