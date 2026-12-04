<!--
	/kit: the Workbench style kit, built from the real $lib/wb components (board
	"Style kit"). It doubles as a test bench: every component is live here, and the
	list, menu and select use real data from the API rather than samples.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import tokensSource from '$lib/styles/tokens.css?raw';
	import { domainsApi } from '$lib/api/domains';
	import { tagsApi } from '$lib/api/tags';
	import type { Domain, TagListItem } from '$lib/types/api';
	import {
		Button,
		Desk,
		Dialog,
		Digits,
		Dither,
		Dot,
		Dropdown,
		HeatCell,
		Loading,
		Pill,
		Row,
		SegmentedBar,
		Select,
		Table,
		Window,
		toast,
		useKeys
	} from '$lib/wb';

	// Motion bench: "Replay" bumps `replay`, which re-mounts the {#key} blocks so
	// their one-shot animations run again. The clock is a real ticking counter.
	let replay = $state(0);
	let clock = $state(0);
	onMount(() => {
		const id = setInterval(() => (clock += 1), 1000);
		return () => clearInterval(id);
	});
	const clockText = $derived(
		`${String(Math.floor(clock / 60)).padStart(2, '0')}:${String(clock % 60).padStart(2, '0')}`
	);

	let domains = $state<Domain[]>([]);
	let tags = $state<TagListItem[]>([]);
	let loadError = $state('');
	let loading = $state(true);

	onMount(async () => {
		try {
			[domains, tags] = await Promise.all([domainsApi.getAll(), tagsApi.getAll()]);
		} catch (e) {
			loadError = e instanceof Error ? e.message : String(e);
		} finally {
			loading = false;
		}
	});

	// Controls demo state.
	let confidence = $state(4);
	let entryType = $state('note');
	let showKns = $state(true);
	let showTags = $state(false);
	let domainId = $state<number | undefined>(undefined);
	let selectedTag = $state<number | null>(null);
	let tableRow = $state(-1);
	let dialogOpen = $state(false);
	let sortBy = $state('Name');
	let ditherLevel = $state<0 | 1 | 2 | 3 | 4>(2);

	const domainOptions = $derived(domains.map((d) => ({ value: d.DomainId, label: d.DomainName })));
	const lastUsed = (iso: string) => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }) : '');

	useKeys(() => [
		{ key: 'F2', label: 'Open dialog', run: () => (dialogOpen = true) },
		{ key: 'F3', label: 'Show toast', run: () => toast.show('Log saved') },
		{ key: 'Enter', label: 'Open row', display: '⏎' }
	]);

	const swatches = [
		{ name: 'Ink', token: '--ink', note: 'text, borders, shadows, selection', dark: true },
		{ name: 'Paper', token: '--paper', note: 'window surface' },
		{ name: 'Desk', token: '--desk', note: 'dithered with --desk-dot' },
		{ name: 'Header', token: '--head', note: 'column heads, group bars' },
		{ name: 'Field', token: '--field', note: 'inputs, selects' },
		{ name: 'Alarm', token: '--alarm', note: 'open questions, cursor, discard, overload', dark: true }
	];

	const roles = [
		{ label: 'Focus', role: 'Focus' },
		{ label: 'Passive', role: 'Passive' },
		{ label: 'Resting', role: 'Resting' },
		{ label: 'Outside', role: 'Outside' }
	];
	const states = ['Active', 'Planned', 'Ended', 'Open', 'Closed', 'Stopped early'];
	const fills = [
		{ cls: 'fill-solid', name: 'Focus · solid' },
		{ cls: 'fill-hatch-soft', name: 'Passive · hatched' },
		{ cls: 'fill-lite', name: 'Outside · light hatch' },
		{ cls: 'fill-grey', name: 'Ended · grey' },
		{ cls: 'fill-checker', name: 'Learn · checker' },
		{ cls: 'fill-dots', name: 'Ticks · dots' }
	];
</script>

<Desk>
	<div class="desk-col" style="--basis:560px">
		<Window title="Colour · one ink, one paper, one alarm">
			<div class="swatches">
				{#each swatches as s (s.token)}
					<div>
						<div class="sw" class:dark={s.dark} style:background="var({s.token})">{s.name}<br />{s.token}</div>
						<p class="note">{s.note}</p>
					</div>
				{/each}
			</div>
			<p class="note pad-x">
				Ink on paper is about 16:1. Alarm on paper is about 4.7:1, so it is fine for bold labels and the
				cursor. Nothing else gets colour.
			</p>
		</Window>

		<Window title="Type · two faces, two jobs" pad>
			<div class="cap">Pixelify Sans · chrome, titles, lists</div>
			<div class="t-display">Knowledge Center</div>
			<div class="t-title">Window title and section head</div>
			<div class="t-ui">List rows, buttons, menu bar (17 to 18)</div>
			<div class="t-label cap">Labels and status bars (14 to 15, never smaller)</div>
			<hr />
			<div class="cap">Space Mono · anything you read or write</div>
			<p>
				Log text, markdown, code and questions use the mono face at 15px with 1.55 line height, so a log reads
				like a printed sheet.<span class="wb-cursor" aria-hidden="true"></span>
			</p>
		</Window>

		<Window title="House rules" pad>
			<dl class="kv">
				<dt>Borders</dt><dd>2px solid ink. Dividers inside lists are 2px dotted.</dd>
				<dt>Depth</dt><dd>Hard 6px offset shadow on windows, 2px on buttons. No blur, no gradients.</dd>
				<dt>Selection</dt><dd>Invert: ink background, paper text. Same rule for menus, rows and tabs.</dd>
				<dt>Focus</dt><dd>Default button gets a second ring. Keyboard focus is the inverted state.</dd>
				<dt>Corners</dt><dd>Buttons 6px, pills round, windows square.</dd>
				<dt>Motion</dt><dd>Steps only, no easing. Only live things move.</dd>
				<dt>Layout</dt><dd>Windows shrink to their content. No stretched windows, no dead space.</dd>
				<dt>Keys</dt><dd>Every screen ends with an F-key bar showing what the keyboard can do.</dd>
			</dl>
		</Window>

		<Window title="Patterns · no colour-coding">
			<div class="pad-block">
				<div class="cap">Season roles</div>
				<div class="chips">
					{#each roles as r (r.role)}<Pill role={r.role}>{r.label}</Pill>{/each}
				</div>
				<div class="cap gap-top">States</div>
				<div class="chips">
					{#each states as s (s)}<Pill status={s}>{s}</Pill>{/each}
					<Pill variant="live">14:57 live</Pill>
					<Pill variant="question" blink>? OPEN</Pill>
				</div>
				<div class="cap gap-top">Fills</div>
				<div class="fills">
					{#each fills as f (f.cls)}
						<div class="fill-swatch">
							<span class="block {f.cls}"></span><span class="note">{f.name}</span>
						</div>
					{/each}
				</div>
			</div>
		</Window>

		<Window title="Ticks, activity, live">
			<div class="pad-block">
				<div class="cap">Ticks · one dot per Tick</div>
				<div class="dots-row">
					<Dot /><Dot /><Dot /><Dot hollow /><Dot /><Dot today live title="Today" />
					<span class="note">today ring pulses only on live views</span>
				</div>
				<div class="cap gap-top">Activity · heat cells (never for Ticks)</div>
				<div class="heat-row">
					{#each [0, 1, 2, 3, 2, 1, 0, 3, 3, 1, 0, 2] as level, i (i)}
						<HeatCell level={level as 0 | 1 | 2 | 3} today={i === 11} />
					{/each}
				</div>
				<div class="cap gap-top">Overload banner</div>
				<div class="stripe-alarm live">FOCUS OVERLOAD · 4 focus domains, the season allows 3</div>
			</div>
		</Window>
	</div>

	<div class="desk-col" style="--basis:520px">
		<Window title="Window anatomy" onclose={() => toast.show('Close box')} onzoom={() => toast.show('Zoom box')}>
			{#snippet status()}3 items · status bar{/snippet}
			<div class="anatomy">
				<ol class="note">
					<li>Close box (left), zoom box (right): try them</li>
					<li>Stripes flank a centred title</li>
					<li>Content on paper</li>
					<li>Status bar: counts, selection</li>
					<li>Hard shadow, bottom right</li>
				</ol>
			</div>
		</Window>

		<Window title="Controls">
			<div class="pad-block">
				<div class="cap">Buttons</div>
				<div class="chips">
					<Button variant="default" onclick={() => toast.show('Log saved')}>Save log</Button>
					<Button>Cancel</Button>
					<Button disabled>Archive</Button>
					<Button variant="danger">Discard</Button>
					<Button small>Small</Button>
				</div>

				<div class="cap gap-top">Fields</div>
				<div class="fields">
					<input type="text" placeholder="Type to search" aria-label="Sample field" />
					<Select
						bind:value={domainId}
						options={domainOptions}
						placeholder={loading ? 'Loading…' : 'Any domain'}
						aria-label="Domain"
					/>
				</div>

				<div class="cap gap-top">Choice</div>
				<div class="choices">
					<label><input type="radio" bind:group={entryType} value="note" /> Note</label>
					<label><input type="radio" bind:group={entryType} value="question" /> Question</label>
					<label><input type="checkbox" bind:checked={showKns} /> KNs</label>
					<label><input type="checkbox" bind:checked={showTags} /> Tags</label>
				</div>

				<div class="cap gap-top">Confidence meter · 10 segments</div>
				<div class="meter">
					<button class="step" aria-label="Lower" onclick={() => (confidence = Math.max(0, confidence - 1))}>−</button>
					<div class="meter-bar"><SegmentedBar value={confidence} label="Confidence" /></div>
					<button class="step" aria-label="Raise" onclick={() => (confidence = Math.min(10, confidence + 1))}>+</button>
					<span class="meter-n">{confidence}/10</span>
				</div>
				<p class="note">In dense lists it collapses to text: {'■'.repeat(confidence)}{'□'.repeat(10 - confidence)}</p>

				<div class="cap gap-top">Progress · blocks</div>
				<SegmentedBar value={confidence} variant="blocks" label="Progress" />

				<div class="cap gap-top">Tags</div>
				<div class="chips">
					{#each tags.slice(0, 8) as tag (tag.TagId)}
						<button
							class="tag"
							class:on={selectedTag === tag.TagId}
							onclick={() => (selectedTag = selectedTag === tag.TagId ? null : tag.TagId)}
							>{tag.Name} <small>{tag.UsageCount}</small></button
						>
					{:else}
						<span class="note">{loading ? 'Loading tags…' : 'No tags yet'}</span>
					{/each}
				</div>
			</div>
		</Window>

		<Window title="List · keyboard selection">
			{#snippet status()}
				{domains.length} domains{tableRow >= 0 ? ` · ${domains[tableRow]?.DomainName} selected` : ''}
			{/snippet}
			{#if loadError}
				<p class="note pad-x">Couldn't load domains: {loadError}</p>
			{:else}
				<Table
					items={domains.slice(0, 6)}
					key={(d) => d.DomainId}
					href={(d) => `/domains/${d.DomainId}`}
					bind:selected={tableRow}
					label="Domains"
					columns={[
						{ key: 'name', label: 'Domain', width: 'minmax(0,1fr)' },
						{ key: 'status', label: 'Status', width: '110px' },
						{ key: 'used', label: 'Last used', width: '90px', align: 'right' }
					]}
				>
					{#snippet cell(d, column)}
						{#if column.key === 'name'}{d.DomainName}
						{:else if column.key === 'status'}<Pill size="sm">{d.DomainStatus}</Pill>
						{:else}{lastUsed(d.LastUsed)}{/if}
					{/snippet}
					{#snippet empty()}{loading ? 'Loading…' : 'No domains yet.'}{/snippet}
				</Table>
				<p class="note pad-x">Click the list or Tab to it, then ↑↓ and ⏎.</p>
			{/if}
		</Window>

		<Window title="Menus, dialogs, toasts" pad>
			<div class="chips">
				<span class="menu-demo">
					<Dropdown
						look="bar"
						label="Sort"
						items={['Name', 'Last used', 'Created'].map((s) => ({
							label: s,
							current: s === sortBy,
							onselect: () => {
								sortBy = s;
								toast.show(`Sorted by ${s}`);
							}
						}))}
					>
						{#snippet trigger()}Sort: {sortBy} ▾{/snippet}
					</Dropdown>
				</span>
				<Button onclick={() => (dialogOpen = true)}>Open dialog</Button>
				<Button onclick={() => toast.show('Log saved')}>Toast</Button>
				<Button onclick={() => toast.show('Could not save', { alarm: true })}>Alarm toast</Button>
			</div>
			<div class="rows-demo">
				<Row head cols="1fr 80px"><span>Row</span><span>State</span></Row>
				<Row cols="1fr 80px"><span>A plain row</span><span>—</span></Row>
				<Row cols="1fr 80px" selected><span>Selected: inverted</span><span>on</span></Row>
				<Row cols="1fr 80px" dim><span>Parent of an open column</span><span>dim</span></Row>
			</div>
		</Window>

		<Window title="Dither · 0 25 50 75 100">
			<div class="pad-block">
				<div class="dither-stage">
					<span class="dither-text">Page content</span>
					<Dither level={ditherLevel} />
				</div>
				<div class="chips gap-top">
					{#each [0, 1, 2, 3, 4] as level (level)}
						<Button small variant={ditherLevel === level ? 'default' : 'normal'} onclick={() => (ditherLevel = level as 0 | 1 | 2 | 3 | 4)}
							>{level * 25}%</Button
						>
					{/each}
				</div>
			</div>
		</Window>

		<Window title="Motion · steps only">
			{#snippet status()}Everything here also runs in the app; reduced motion stops it{/snippet}
			<div class="pad-block motion">
				<div class="chips">
					<Button small variant="default" onclick={() => replay++}>Replay</Button>
				</div>
				{#key replay}
					<div class="motion-grid">
						<span class="cap">Window zoom</span>
						<div class="zoom-stage"><Window title="Opened" zoom><p class="hint pad-s">Lands after a dashed rect.</p></Window></div>
						<span class="cap">Bar grows</span>
						<SegmentedBar variant="solid" value={7} max={10} height={18} />
						<span class="cap">Pips light</span>
						<SegmentedBar value={6} segments={10} height={14} />
						<span class="cap">Tick lands</span>
						<span><span class="wb-pop tick-dot"></span></span>
						<span class="cap">Saved row</span>
						<span class="wb-flash flash-row">Saved: this row flashes twice</span>
					</div>
				{/key}
				<div class="motion-grid">
					<span class="cap">Timer digits</span>
					<span class="big-digits"><Digits text={clockText} blink /></span>
					<span class="cap">Live</span>
					<span class="chips"><Pill variant="question">2 open</Pill><Pill variant="live">● live</Pill><Dot today live /></span>
				</div>
				<Loading label="Loading knowledge nodes…" rows={2} />
			</div>
		</Window>

		<Window title="Tokens · src/lib/styles/tokens.css">
			<pre class="tokens">{tokensSource.replace(/\/\*[\s\S]*?\*\/\n?/, '').trim()}</pre>
		</Window>
	</div>
</Desk>

<Dialog
	open={dialogOpen}
	title="End this season?"
	escLabel="Keep going"
	onclose={() => (dialogOpen = false)}
	keys={[{ key: 'Tab', label: 'Next field', display: 'Tab' }]}
>
	<p>
		This is a dialog: a raised window over the dithered scrim. Esc, the close box and "Keep going" all close
		it. Tab stays inside.
	</p>
	{#snippet actions()}
		<Button variant="danger" onclick={() => (dialogOpen = false)}>End season</Button>
		<Button variant="default" onclick={() => (dialogOpen = false)}>Keep going</Button>
	{/snippet}
</Dialog>

<style>
	.pad-block {
		padding: 18px 20px;
	}
	.pad-x {
		padding: 0 20px 18px;
	}
	.gap-top {
		margin-top: 18px;
		padding-top: 16px;
		border-top: var(--line-dotted);
	}
	.cap {
		margin-bottom: 10px;
	}
	.note {
		margin: 6px 0 0;
		font-family: var(--font-read);
		font-size: 13px;
		line-height: var(--leading-read);
	}

	.swatches {
		padding: 18px 20px;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
		gap: 12px;
	}
	.sw {
		height: 84px;
		border: var(--line);
		display: flex;
		align-items: flex-end;
		padding: 8px;
		font-size: 15px;
	}
	.sw.dark {
		color: var(--paper);
	}

	.t-display {
		font-size: var(--text-display);
		font-weight: 700;
		line-height: 1.1;
	}
	.t-title {
		font-size: var(--text-title);
		font-weight: 600;
		margin-top: 4px;
	}
	.t-ui {
		margin-top: 4px;
	}
	.t-label {
		margin-top: 4px;
		font-size: 15px;
	}

	.kv {
		display: grid;
		grid-template-columns: 110px 1fr;
		gap: 6px 14px;
		margin: 0;
		font-size: 14px;
	}
	.kv dd {
		margin: 0;
		font-family: var(--font-read);
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px 14px;
	}
	.fills {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 10px;
	}
	.fill-swatch {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.fill-swatch .note {
		margin: 0;
	}
	.block {
		width: 40px;
		height: 22px;
		border: var(--line);
		flex: none;
	}
	.dots-row,
	.heat-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.heat-row {
		gap: 3px;
	}
	.dots-row .note {
		margin: 0 0 0 10px;
	}

	.anatomy {
		padding: 14px 20px;
	}
	.anatomy ol {
		margin: 0;
		padding-left: 20px;
	}

	.fields {
		display: flex;
		flex-wrap: wrap;
		gap: 14px;
		align-items: center;
	}
	.fields input {
		flex: 1 1 220px;
		width: auto;
	}
	.fields :global(.select) {
		flex: 1 1 180px;
	}
	.choices {
		display: flex;
		flex-wrap: wrap;
		gap: 12px 26px;
	}
	.choices label {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 17px;
		letter-spacing: 0;
	}
	.meter {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.meter-bar {
		flex: 1;
		max-width: 300px;
	}
	.step {
		width: 30px;
		height: 30px;
		padding: 0;
		font-size: 20px;
		font-weight: 700;
	}
	.meter-n {
		font-size: 20px;
		font-weight: 700;
	}
	.tag {
		gap: 8px;
		padding: 2px 12px;
		border-radius: var(--radius-pill);
		box-shadow: none;
		font-weight: 400;
		font-size: 16px;
	}
	.tag small {
		font-size: 13px;
	}
	.tag.on,
	.tag.on:hover {
		background: var(--sel-bg);
		color: var(--sel-fg);
	}

	.menu-demo {
		border: var(--line);
	}
	.rows-demo {
		margin-top: 18px;
		border: var(--line);
	}

	.dither-stage {
		position: relative;
		height: 90px;
		border: var(--line);
		display: grid;
		place-items: center;
	}
	.dither-text {
		font-size: 24px;
		font-weight: 700;
	}

	.tokens {
		margin: 0;
		padding: 16px 20px;
		font-size: 13px;
		line-height: 1.6;
		overflow-x: auto;
		max-height: 420px;
	}
	.motion {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}
	.motion-grid {
		display: grid;
		grid-template-columns: 130px minmax(0, 1fr);
		gap: 12px 14px;
		align-items: center;
	}
	.zoom-stage {
		max-width: 260px;
	}
	.pad-s {
		padding: 10px 12px;
	}
	.tick-dot {
		display: inline-block;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--ink);
	}
	.flash-row {
		display: block;
		padding: 6px 10px;
		border: var(--line);
		font-family: var(--font-ui);
	}
	.big-digits {
		font-family: var(--font-ui);
		font-size: 40px;
		font-weight: 700;
	}
</style>
