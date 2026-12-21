<script lang="ts">
	import ConnectedAppsSettings from '$lib/components/settings/ConnectedAppsSettings.svelte';
	import PasskeysSettings from '$lib/components/settings/PasskeysSettings.svelte';
	import ThemeSettings from '$lib/components/settings/ThemeSettings.svelte';
	import { Desk, useKeys } from '$lib/wb';

	useKeys(() => [{ key: 'Esc', label: 'Back', run: () => history.back() }]);
</script>

<!-- Settings: one window per section, in a single column. A new setting gets its own window. -->
<Desk narrow>
	<div class="desk-col stack" style="--basis:640px">
		<ThemeSettings />
		<PasskeysSettings />
		<ConnectedAppsSettings />
	</div>
</Desk>

<style>
	.stack {
		display: flex;
		flex-direction: column;
		gap: var(--gap-desk);
	}
</style>
