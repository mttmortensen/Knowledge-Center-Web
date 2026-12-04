<!--
	The phone's top bar (board "Mobile"), in place of the menu bar below 640px:

	  Home:        ◆ KC ▾                       [timer]  ⚙
	  elsewhere:   ◀  Knowledge Nodes ▾         [timer]  ⚙

	◀ goes back. The title is a menu of every section, since the tab bar only
	has room for four of them. 44px tall: every target here is thumb-sized.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { logout } from '$lib/api/auth';
	import { timer } from '$lib/stores/timer.svelte';
	import { SECTIONS, isIn, sectionOf } from '$lib/nav/sections';
	import { Dropdown, Pill, type MenuItem } from '$lib/wb';

	const path = $derived(page.url.pathname);
	const home = $derived(path === '/dashboard' || path === '/');
	const section = $derived(sectionOf(path));

	const sectionItems = $derived<MenuItem[]>(
		SECTIONS.map((s) => ({ href: s.href, label: s.label, current: isIn(path, s.href) }))
	);
	const gearItems: MenuItem[] = [
		{ label: 'Settings', href: '/settings' },
		{ label: 'Themes', href: '/settings#themes' },
		{ label: 'Log out', danger: true, onselect: handleLogout }
	];

	async function handleLogout() {
		await logout();
		goto('/login');
	}

	const timerText = $derived(
		timer.error ? 'Timer needs you' : `${timer.display}${timer.countInSeconds ? 's' : ''}`
	);
</script>

<header class="phone-top">
	{#if !home}
		<button type="button" class="back" aria-label="Back" onclick={() => history.back()}>◀</button>
	{/if}
	<Dropdown items={sectionItems} label="Go to a section">
		{#snippet trigger()}<span class="title">{home ? '◆ KC' : (section?.label ?? 'KC')} ▾</span>{/snippet}
	</Dropdown>

	<span class="right">
		{#if timer.open}
			<a href="/tracking" class="timer" title={timer.session?.NodeTitle ?? 'Timer'}>
				<Pill variant={timer.error ? 'dashed' : timer.paused ? 'outline' : 'live'} blink={!!timer.error}
					>{timer.paused && !timer.error ? `‖ ${timerText}` : timerText}</Pill
				>
			</a>
		{/if}
		<Dropdown items={gearItems} look="plain" align="right" label="Settings menu">
			{#snippet trigger()}<span class="gear">⚙</span>{/snippet}
		</Dropdown>
	</span>
</header>

<style>
	.phone-top {
		display: none;
	}
	@media (max-width: 640px) {
		.phone-top {
			position: sticky;
			top: 0;
			z-index: 30;
			display: flex;
			align-items: center;
			gap: 4px;
			min-height: 44px;
			padding: 0 6px;
			padding-top: env(safe-area-inset-top);
			background: var(--paper);
			border-bottom: var(--line);
			font-family: var(--font-ui);
		}
	}
	.back {
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		border: 0;
		box-shadow: none;
		background: transparent;
		font-size: 20px;
	}
	.title {
		font-size: 19px;
		font-weight: 600;
		line-height: 40px;
	}
	.right {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.timer {
		text-decoration: none;
		color: inherit;
	}
	.gear {
		display: inline-block;
		min-width: 32px;
		line-height: 40px;
		font-size: 20px;
		text-align: center;
	}
</style>
