import { useSuspenseQuery } from '@tanstack/react-query';
import { snapshotQueryOptions } from '../lib/api';
import type { AppSnapshot } from '../types/api';

export function useSnapshot(): AppSnapshot {
  return useSuspenseQuery(snapshotQueryOptions).data;
}
