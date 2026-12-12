import type {
  LocationUpdatePayload,
  MatchDto,
  StartMatchInput,
} from '@manhunt/types';
import { api } from '@/lib/http/api-client';

/** Reading a match, starting it and ending it. The lobby's endpoints are in `lobby.api.ts`. */
export const matchApi = {
  current: () => api.get<{ match: MatchDto | null }>('/matches/current'),
  get: (id: string) => api.get<MatchDto>(`/matches/${id}`),
  start: (id: string, host: StartMatchInput) =>
    api.post<MatchDto>(`/matches/${id}/start`, host),
  end: (id: string) => api.post<MatchDto>(`/matches/${id}/end`),
  /** Out of the match in progress, free to join another. Not the host. */
  leave: (id: string) => api.post<void>(`/matches/${id}/leave`),
  /** Only from the background: in the foreground it goes over the socket. */
  reportLocation: (id: string, position: LocationUpdatePayload) =>
    api.post<{ at: string }>(`/matches/${id}/location`, position),
};
