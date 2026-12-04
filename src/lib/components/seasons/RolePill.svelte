<script lang="ts">
	// A season role as a pattern pill (Focus solid, Passive hatched, Resting dotted,
	// Outside light hatch), optionally labelled with other text, e.g. a domain name.
	import type { SeasonStatsRole } from '$lib/types/api';
	import { Pill } from '$lib/wb';

	let {
		role,
		label,
		size = 'md'
	}: { role: SeasonStatsRole | 'Resting'; label?: string; size?: 'sm' | 'md' | 'lg' } = $props();
</script>

<Pill {role} {size} title={label ? role : undefined}>{label ?? role}</Pill>
