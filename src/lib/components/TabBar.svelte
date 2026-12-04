<!--
	The phone's tab bar (board "Mobile"), in place of the F-key bar below 640px:
	Home · KNs · Logs · Tags · New. Ink, with the current tab inverted to paper.
	"New" opens upward with the same choices as the desktop "+ New" menu.
	Each cell is at least 60px tall; the bar sits above the home indicator.
-->
<script lang="ts">
	import { page } from '$app/state';
	import { timer } from '$lib/stores/timer.svelte';
	import { isIn } from '$lib/nav/sections';
	import { Dropdown, type MenuItem } from '$lib/wb';

	const path = $derived(page.url.pathname);

	const tabs = [
		{ href: '/dashboard', glyph: '▤', label: 'Home' },
		{ href: '/nodes', glyph: '◈', label: 'KNs' },
		{ href: '/logs', glyph: '≡', label: 'Logs' },
		{ href: '/tags', glyph: '◇', label: 'Tags' }
	];

	const newItems = $derived<MenuItem[]>([
		{ label: 'Log', href: '/logs/new' },
		{ label: 'Action', href: '/actions/new' },
		{ label: 'Learn session', href: '/learn?new=1' },
		...(timer.open ? [] : [{ label: 'Start a timer', href: '/tracking?start' }])
	]);
</script>

<nav class="tabbar" aria-label="Sections">
	{#each tabs as t (t.href)}
		<a href={t.href} class:cur={isIn(path, t.href)} aria-current={isIn(path, t.href) ? 'page' : undefined}
			><span aria-hidden="true">{t.glyph}</span>{t.label}</a
		>
	{/each}
	<span class="new">
		<Dropdown items={newItems} look="tab" drop="up" align="right" label="New">
			{#snippet trigger()}<span aria-hidden="true">＋</span>New{/snippet}
		</Dropdown>
	</span>
</nav>

<style>
	.tabbar {
		display: none;
	}
	@media (max-width: 640px) {
		.tabbar {
			position: sticky;
			bottom: 0;
			z-index: 30;
			display: grid;
			grid-template-columns: repeat(5, minmax(0, 1fr));
			padding-bottom: env(safe-area-inset-bottom);
			border-top: 3px solid var(--rule);
			background: var(--bar-bg);
			color: var(--bar-fg);
			font-family: var(--font-ui);
			font-size: 15px;
		}
	}
	a {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-height: 60px;
		color: inherit;
		text-decoration: none;
	}
	a.cur {
		background: var(--bar-fg);
		color: var(--bar-bg);
	}
	.new {
		display: flex;
	}
	.new :global(.dropdown) {
		width: 100%;
	}
</style>
