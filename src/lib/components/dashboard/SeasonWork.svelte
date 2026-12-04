<!--
	Dashboard "This season · where the work went": the share of scored work per
	role as one patterned bar, then each role's domains with their scores. Roles are
	patterns, not colours: Focus solid, Passive hatched, Outside light hatch, and
	Resting (active domains left out of the season) a dotted box.
-->
<script lang="ts">
	import type { Domain, SeasonDetails, SeasonDomainStats } from '$lib/types/api';
	import { roleShares } from '$lib/seasons/stats';
	import { formatMinutes } from '$lib/tracking/format';
	import { Pill, Window } from '$lib/wb';

	let { season, domains }: { season: SeasonDetails; domains: Domain[] } = $props();

	const stats = $derived(season.Stats);
	const shares = $derived(stats ? roleShares(stats) : { focus: 0, passive: 0, outside: 0 });
	const byRole = (role: string) => stats?.ByDomain.filter((d) => d.Role === role) ?? [];
	const focus = $derived(byRole('Focus'));
	const passive = $derived(byRole('Passive'));
	const outside = $derived(byRole('Outside').filter((d) => d.Score > 0));
	const resting = $derived(
		domains.filter(
			(d) => !d.IsArchived && !season.Domains.some((s) => s.DomainId === d.DomainId) && !outside.some((o) => o.DomainId === d.DomainId)
		)
	);

	const pct = (n: number) => `${Math.round(n * 10) / 10}%`;

	/** "26 Ticks · 6 Learn entries": only the kinds of work that happened. */
	function breakdown(d: SeasonDomainStats): string {
		const parts: [number, string, string][] = [
			[d.Ticks ?? 0, 'Tick', 'Ticks'],
			[d.Logs, 'log', 'logs'],
			[d.ActionsCompleted, 'action done', 'actions done'],
			[d.LearnEntries, 'Learn entry', 'Learn entries']
		];
		const text = parts.filter(([n]) => n > 0).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
		return text.length ? text.join(' · ') : 'no work yet';
	}

	const columns = $derived([
		{ role: 'Focus', note: 'main attention', items: focus, grow: 2 },
		{ role: 'Passive', note: 'kept alive', items: passive, grow: 1 },
		...(outside.length ? [{ role: 'Outside', note: 'worked, not in the season', items: outside, grow: 1 }] : [])
	]);
</script>

<Window title="This season · where the work went">
	{#if stats}
		<div class="share">
			<div class="bar" role="img" aria-label="Focus {pct(shares.focus)}, Passive {pct(shares.passive)}, Outside {pct(shares.outside)}">
				{#if shares.focus > 0}<span class="fill-solid" style:width="{shares.focus}%"></span>{/if}
				{#if shares.passive > 0}<span class="fill-hatch" style:width="{shares.passive}%"></span>{/if}
				{#if shares.outside > 0}<span class="fill-lite" style:width="{shares.outside}%"></span>{/if}
			</div>
			<div class="legend">
				<span>■ Focus {pct(shares.focus)}</span>
				<span>▨ Passive {pct(shares.passive)}</span>
				{#if shares.outside > 0}<span>▫ Outside {pct(shares.outside)}</span>{/if}
				<span class="end">
					{stats.ActiveDays} of {season.DaysElapsed} days active{#if stats.Tracking}
						· {formatMinutes(stats.Tracking.FocusMinutes * 60)} tracked{/if}
				</span>
			</div>
		</div>
	{/if}

	<div class="roles">
		{#each columns as col (col.role)}
			<div class="role" style:--grow={col.grow}>
				<div class="role-head"><Pill role={col.role}>{col.role}</Pill><span>{col.note}</span></div>
				{#each col.items as d (d.DomainId)}
					<a class="domain" href="/domains/{d.DomainId}">
						<span class="name">{d.DomainName}</span>
						<span class="score">{d.Score}</span>
						<span class="parts">{breakdown(d)}</span>
					</a>
				{:else}
					<p class="none">None</p>
				{/each}
			</div>
		{/each}
		<div class="role" style:--grow={1}>
			<div class="role-head"><Pill role="Resting">Resting</Pill><span>not in the season</span></div>
			{#if resting.length}
				<div class="resting">
					{#each resting as d (d.DomainId)}<a href="/domains/{d.DomainId}">{d.DomainName}</a>{/each}
				</div>
			{:else}
				<p class="none">Every active domain is in the season.</p>
			{/if}
		</div>
	</div>
</Window>

<style>
	.share {
		padding: 14px 18px;
		border-bottom: var(--line);
	}
	.bar {
		display: flex;
		height: 24px;
		border: var(--line);
		background: var(--paper);
	}
	.bar span + span {
		border-left: var(--line);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 18px;
		margin-top: 6px;
		font-size: 15px;
	}
	.legend .end {
		margin-left: auto;
	}

	.roles {
		padding: 16px 18px;
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 22px;
	}
	.role {
		flex: var(--grow) 1 220px;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.role-head {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
	}
	.domain {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 6px 8px;
		align-items: baseline;
		padding: 10px 12px;
		border: var(--line);
		background: var(--paper);
		box-shadow: var(--shadow-card);
		border-radius: var(--radius-win);
		color: var(--ink);
		text-decoration: none;
	}
	.domain:hover {
		background: var(--head);
		color: var(--ink);
	}
	.name {
		font-size: 18px;
		font-weight: 700;
		line-height: 1.1;
	}
	.score {
		font-size: 22px;
		font-weight: 700;
	}
	.parts {
		grid-column: 1 / -1;
		font-size: 14px;
	}
	.resting {
		display: flex;
		flex-direction: column;
		padding: 10px 12px;
		border: var(--line-dotted);
		border-radius: var(--radius-win);
		font-size: 16px;
		line-height: 1.6;
	}
	.resting a {
		text-decoration: none;
		align-self: flex-start;
	}
	.resting a:hover {
		text-decoration: underline;
	}
	.none {
		margin: 0;
		font-size: 14px;
	}
</style>
