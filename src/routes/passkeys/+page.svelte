<script lang="ts">
	import { goto } from '$app/navigation';
	// Passkeys moved into Settings; keep old links working.
	goto('/settings#passkeys', { replaceState: true });
</script>
