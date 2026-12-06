import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { isRecord } from '../../util/isRecord';
import { request, snapshotQueryOptions } from '../lib/api';

const actionMutationKey = ['app-action'];

export interface ActionRequest {
  path: string;
  method?: 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  busyTarget?: number;
}

export function useAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: actionMutationKey,
    mutationFn: async ({ path, method = 'POST', body }: ActionRequest): Promise<void> => {
      await request(path, method, body);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: snapshotQueryOptions.queryKey }),
  });
}

export function useBusyTargets(): ReadonlySet<number> {
  const targets = useMutationState({
    filters: { mutationKey: actionMutationKey, status: 'pending' },
    select: ({ state: { variables } }) =>
      isRecord(variables) && typeof variables.busyTarget === 'number'
        ? variables.busyTarget
        : undefined,
  });
  return new Set(targets.filter((target) => target !== undefined));
}

export function useLatestActionError(): string {
  const errors = useMutationState({
    filters: { mutationKey: actionMutationKey },
    select: (mutation) => mutation.state.error,
  });
  return errors.at(-1)?.message ?? '';
}
