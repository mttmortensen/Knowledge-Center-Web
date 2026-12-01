import { api } from './client';
import type { Tick, TickCreateInput } from '$lib/types/api';

export const ticksApi = {
	/** Newest first; pass a node id for just that node's Ticks. */
	getAll: (nodeId?: number) => api.get<Tick[]>(nodeId ? `/ticks?nodeId=${nodeId}` : '/ticks'),
	create: (input: TickCreateInput) => api.post<Tick>('/ticks', input),
	delete: (id: number) => api.delete<void>(`/ticks/${id}`)
};
