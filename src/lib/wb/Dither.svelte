<!--
	An ink overlay at 0, 25, 50, 75 or 100% coverage, drawn as a 2×2 pixel pattern
	(a 1-bit screen can't do transparency, it dithers). The page-change dissolve in
	phase 6 steps through these levels and swaps the page at 100%.

	The pattern is a CSS mask over an ink fill, so the colour still comes from the
	--ink token rather than being baked into the image.
-->
<script lang="ts">
	interface Props {
		level: 0 | 1 | 2 | 3 | 4;
		/** Cover the whole viewport (fixed) instead of the nearest positioned parent. */
		cover?: boolean;
	}

	let { level, cover = false }: Props = $props();

	// Which pixels of each 2×2 tile are ink, per level.
	const PIXELS: Record<number, [number, number][]> = {
		1: [[0, 0]],
		2: [
			[0, 0],
			[1, 1]
		],
		3: [
			[0, 0],
			[1, 1],
			[1, 0]
		]
	};

	const mask = $derived.by(() => {
		const px = PIXELS[level];
		if (!px) return undefined;
		const rects = px.map(([x, y]) => `<rect x='${x}' y='${y}' width='1' height='1'/>`).join('');
		const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='2' height='2' shape-rendering='crispEdges'>${rects}</svg>`;
		return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / 2px 2px repeat`;
	});
</script>

{#if level > 0}
	<div class="dither" class:cover style={mask ? `mask: ${mask}; -webkit-mask: ${mask}` : undefined} aria-hidden="true"></div>
{/if}

<style>
	.dither {
		position: absolute;
		inset: 0;
		background: var(--ink);
		pointer-events: none;
		z-index: 80;
	}
	.cover {
		position: fixed;
	}
</style>
