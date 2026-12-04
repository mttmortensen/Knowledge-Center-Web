<!--
	The menu bar (board "Home 1 · Navigation menus"):

	  ◆ KC | Library ▾ | Seasons | Tracking        demo mode · 14:57 · + New ▾ · ◆ · ⚙

	The glyph beside the gear is the theme button: it shows the current theme's
	glyph and switches themes on the spot (see $lib/stores/theme.svelte.ts).

	The section you're in is inverted. The menus are <Dropdown>s, which bring their
	own keys (↑↓ ⏎ Esc) while open. The timer pill shows the open Tracking timer
	counting down and marches while it runs.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { auth } from '$lib/stores/auth.svelte';
	import { logout } from '$lib/api/auth';
	import { timer } from '$lib/stores/timer.svelte';
	import { theme } from '$lib/stores/theme.svelte';
	import { Dropdown, Pill, type MenuItem } from '$lib/wb';

	const path = $derived(page.url.pathname);
	const isIn = (href: string) => path === href || path.startsWith(`${href}/`);

	const library = [
		{ href: '/domains', label: 'Domains' },
		{ href: '/nodes', label: 'Knowledge Nodes' },
		{ href: '/logs', label: 'Logs' },
		{ href: '/learn', label: 'Learn' },
		{ href: '/actions', label: 'Actions' },
		{ href: '/tags', label: 'Tags' }
	];

	const libraryItems = $derived<MenuItem[]>(library.map((l) => ({ ...l, current: isIn(l.href) })));
	const inLibrary = $derived(library.some((l) => isIn(l.href)));

	// The real app also offers "Start a timer" here when none is open.
	const newItems = $derived<MenuItem[]>([
		{ label: 'Log', href: '/logs/new' },
		{ label: 'Action', href: '/actions/new' },
		...(timer.open ? [] : [{ label: 'Start a timer', href: '/tracking?start' }])
	]);

	const themeItems = $derived<MenuItem[]>([
		...theme.list.map((t) => ({
			label: `${t.glyph}  ${t.label}`,
			checked: t.id === theme.current,
			onselect: () => theme.use(t.id)
		})),
		{ label: 'Theme settings…', href: '/settings#themes', divider: true }
	]);

	const gearItems: MenuItem[] = [
		{ label: 'Settings', href: '/settings' },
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

<header class="menubar">
	<a href="/dashboard" class="item brand" class:on={isIn('/dashboard')}>◆ KC</a>

	<Dropdown items={libraryItems} active={inLibrary} label="Library menu">
		{#snippet trigger()}Library ▾{/snippet}
	</Dropdown>
	<a href="/seasons" class="item" class:on={isIn('/seasons')}>Seasons</a>
	<a href="/tracking" class="item" class:on={isIn('/tracking')}>Tracking</a>

	<span class="right">
		{#if auth.isDemo}
			<Pill variant="dotted" size="sm">demo mode</Pill>
		{/if}
		{#if timer.open}
			<a
				href="/tracking"
				class="timer"
				title="{timer.session?.NodeTitle ?? 'Timer'}{timer.paused ? ' (paused)' : ''}"
			>
				<Pill
					variant={timer.error ? 'dashed' : timer.paused ? 'outline' : 'live'}
					blink={!!timer.error}
					size="lg">{timer.paused && !timer.error ? `‖ ${timerText}` : timerText}</Pill
				>
			</a>
		{/if}
		<Dropdown items={newItems} look="button" align="right" label="New">
			{#snippet trigger()}+ New ▾{/snippet}
		</Dropdown>
		<Dropdown items={themeItems} look="plain" align="right" label="Theme: {theme.nameOf(theme.current)}">
			{#snippet trigger()}{theme.info.glyph}{/snippet}
		</Dropdown>
		<Dropdown items={gearItems} look="plain" align="right" label="Settings menu">
			{#snippet trigger()}⚙{/snippet}
		</Dropdown>
	</span>
</header>

<style>
	.menubar {
		position: sticky;
		top: 0;
		z-index: 30;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px;
		min-height: 34px;
		padding: 0 10px;
		background: var(--paper);
		border-bottom: var(--line);
		font-family: var(--font-ui);
		font-size: 18px;
	}
	.item {
		padding: 2px 10px;
		color: var(--ink);
		text-decoration: none;
	}
	.item:hover {
		background: var(--head);
		color: var(--ink);
	}
	.item.on,
	.item.on:hover {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}
	.brand {
		font-weight: 700;
	}
	.right {
		margin-left: auto;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		padding: 3px 0;
	}
	.timer {
		text-decoration: none;
		font-variant-numeric: tabular-nums;
	}
	.timer:hover {
		background: none;
		color: inherit;
	}
</style>
