<!--
	The "How seasons work" window: the four rules and the four role patterns.
	Beside the seasons list and the Plan a season form.
-->
<script lang="ts">
	import { Window } from '$lib/wb';
	import RolePill from './RolePill.svelte';
</script>

<Window title="How seasons work">
	<div class="help">
		<p>▸ A season is a time-boxed focus over the domains you already have.</p>
		<p>▸ Each domain in it is Focus or Passive. The rest are Resting.</p>
		<p>▸ One season is Active at a time. Planned dates can’t overlap.</p>
		<p>▸ A season only ends when you end it. The planned end is a target.</p>
		<div class="roles">
			<RolePill role="Focus" />
			<RolePill role="Passive" />
			<RolePill role="Resting" />
			<RolePill role="Outside" />
		</div>
	</div>
</Window>

<style>
	.help {
		padding: 14px 16px;
		display: flex;
		flex-direction: column;
		gap: 9px;
		font-family: var(--font-ui);
		font-size: 16px;
		line-height: 1.4;
	}
	p {
		margin: 0;
		font-family: inherit;
		font-size: inherit;
	}
	.roles {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		padding-top: 10px;
		border-top: var(--line-dotted);
	}
</style>
