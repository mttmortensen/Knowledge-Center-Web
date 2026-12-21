<script lang="ts">
	import ConnectedAppsSettings from '$lib/classic/components/settings/ConnectedAppsSettings.svelte';
	import PasskeysSettings from '$lib/classic/components/settings/PasskeysSettings.svelte';
	import ThemeSettings from '$lib/classic/components/settings/ThemeSettings.svelte';
</script>

<!-- One page of stacked section cards; a new setting gets its own card here. -->
<div class="container">
	<h1>Settings</h1>
	<div class="sections">
		<ThemeSettings />
		<PasskeysSettings />
		<ConnectedAppsSettings />
	</div>
</div>

<style>
	.sections {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
</style>
