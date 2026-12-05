<script lang="ts">
	// New log, picking the node. The form itself is shared with /nodes/[id]/logs/new.
	import LogForm from '$lib/components/LogForm.svelte';
	import { Desk } from '$lib/wb';
</script>

<Desk narrow>
	<div class="desk-col" style="--basis:760px">
		<LogForm />
	</div>
</Desk>
