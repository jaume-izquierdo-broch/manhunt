import type { MatchDto, StartMatchInput } from '@manhunt/types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { matchApi } from './match.api';

export const matchKeys = {
  current: ['matches', 'current'] as const,
};

/** The user's unfinished match (lobby or live), or null. */
export function useCurrentMatch() {
  return useQuery({
    queryKey: matchKeys.current,
    queryFn: matchApi.current,
    select: (data) => data.match,
  });
}

/**
 * Reads the open match's id from the cache at call time. A screen's own
 * `useCurrentMatch` only catches up on its next render, a tick after the cache
 * changes: too late for code that runs right after leaving a match.
 */
export function useReadCurrentMatchId() {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      queryClient.getQueryData<{ match: MatchDto | null }>(matchKeys.current)
        ?.match?.id,
    [queryClient],
  );
}

/** After creating, joining or leaving, updates the "current match" without refetching. */
export function useSetCurrentMatch() {
  const queryClient = useQueryClient();
  return (match: MatchDto | null) =>
    queryClient.setQueryData(matchKeys.current, { match });
}

/** Returns the started match. The lobby shows it right away instead of waiting for the socket. */
export function useStartMatch(matchId: string) {
  return useMutation({
    mutationFn: (host: StartMatchInput) => matchApi.start(matchId, host),
  });
}

/** The host ends a match in progress: nobody wins. Returns the finished match. */
export function useEndMatch(matchId: string) {
  return useMutation({ mutationFn: () => matchApi.end(matchId) });
}

/** A player (not the host) leaves a match in progress. */
export function useLeaveMatch(matchId: string) {
  return useMutation({ mutationFn: () => matchApi.leave(matchId) });
}
