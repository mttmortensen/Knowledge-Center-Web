import { api } from './client';
import type { TrackingCheckIn, TrackingNodeSummary, TrackingSession, TrackingSessionStatus } from '$lib/types/api';

function query(params: Record<string, string | number | undefined>): string {
	const parts = Object.entries(params)
		.filter(([, v]) => v !== undefined && v !== '')
		.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`);
	return parts.length ? `?${parts.join('&')}` : '';
}

export const trackingApi = {
	/** The open timer (Running or Paused), or null when none is (the API answers 204). */
	getTimer: async () => (await api.get<TrackingSession | undefined>('/tracking/timer')) ?? null,
	/** Only one timer can be open at a time (409 otherwise). PlannedMinutes is 1-240. */
	start: (input: { NodeId: number; PlannedMinutes: number; Note?: string }) =>
		api.post<TrackingSession>('/tracking/timer/start', input),
	pause: () => api.post<TrackingSession>('/tracking/timer/pause'),
	resume: () => api.post<TrackingSession>('/tracking/timer/resume'),
	/** Records the timer as completed with the time it ran. CheckIn also ticks the node off today. */
	stop: (input: { Note?: string; CheckIn?: boolean } = {}) =>
		api.post<TrackingSession>('/tracking/timer/stop', input),
	/** Throws the open timer away (kept server-side as Cancelled, not counted). */
	cancel: () => api.post<TrackingSession>('/tracking/timer/cancel'),

	/** Newest first. */
	getSessions: (
		filter: { nodeId?: number; status?: TrackingSessionStatus; from?: string; limit?: number } = {}
	) => api.get<TrackingSession[]>(`/tracking/sessions${query(filter)}`),
	deleteSession: (id: number) => api.delete<void>(`/tracking/sessions/${id}`),

	/** Newest day first. Days are yyyy-MM-dd. */
	getCheckIns: (filter: { nodeId?: number; from?: string; to?: string } = {}) =>
		api.get<TrackingCheckIn[]>(`/tracking/check-ins${query(filter)}`),
	/** Adds a Tick on a node for today, or an earlier day. Every call adds one. */
	checkIn: (nodeId: number, input: { Day?: string; Note?: string } = {}) =>
		api.post<TrackingCheckIn>(`/tracking/check-ins/${nodeId}`, input),
	/** Takes back the node's latest Tick on a day (today by default). */
	uncheck: (nodeId: number, day?: string) =>
		api.delete<void>(`/tracking/check-ins/${nodeId}${query({ day })}`),

	/** A node's tick-offs, streaks and focus time over a range (default: last 30 days). */
	getNodeSummary: (nodeId: number, from?: string, to?: string) =>
		api.get<TrackingNodeSummary>(`/tracking/knowledge-node/${nodeId}${query({ from, to })}`)
};
