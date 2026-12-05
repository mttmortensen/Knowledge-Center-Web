<script lang="ts">
	// New action, picking the node. The form is shared with /nodes/[id]/actions/new.
	import ActionForm from '$lib/components/ActionForm.svelte';
	import { Desk } from '$lib/wb';
</script>

<Desk narrow>
	<div class="desk-col" style="--basis:720px">
		<ActionForm />
	</div>
</Desk>
