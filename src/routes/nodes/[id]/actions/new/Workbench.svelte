<script lang="ts">
	// New action on one node: the shared form with the node fixed.
	import { page } from '$app/state';
	import ActionForm from '$lib/components/ActionForm.svelte';
	import { Desk } from '$lib/wb';

	const nodeId = $derived(Number(page.params.id));
</script>

<Desk narrow>
	<div class="desk-col" style="--basis:720px">
		{#key nodeId}<ActionForm fixedNodeId={nodeId} />{/key}
	</div>
</Desk>
