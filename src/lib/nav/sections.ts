// Every section of the app, for the menus that list them: the desktop menu
// bar (Library ▾, Seasons, Tracking) and the phone's top-bar menu.

export interface Section {
	href: string;
	label: string;
	/** Short name for the phone top bar. */
	short?: string;
}

export const LIBRARY: Section[] = [
	{ href: '/domains', label: 'Domains' },
	{ href: '/nodes', label: 'Knowledge Nodes', short: 'KNs' },
	{ href: '/logs', label: 'Logs' },
	{ href: '/learn', label: 'Learn' },
	{ href: '/actions', label: 'Actions' },
	{ href: '/tags', label: 'Tags' }
];

export const SECTIONS: Section[] = [
	{ href: '/dashboard', label: 'Home' },
	...LIBRARY,
	{ href: '/seasons', label: 'Seasons' },
	{ href: '/tracking', label: 'Tracking' },
	{ href: '/settings', label: 'Settings' }
];

export const isIn = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** The section a path belongs to (for the phone's top-bar title). */
export function sectionOf(path: string): Section | undefined {
	return SECTIONS.find((s) => isIn(path, s.href));
}
