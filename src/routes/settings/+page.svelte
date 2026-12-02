<script lang="ts">
	import PasskeysSettings from '$lib/components/settings/PasskeysSettings.svelte';
</script>

<!-- One page of stacked section cards; a new setting gets its own card here. -->
<div class="container">
	<h1>Settings</h1>
	<div class="sections">
		<PasskeysSettings />
	</div>
</div>

<style>
	.sections {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
</style>
