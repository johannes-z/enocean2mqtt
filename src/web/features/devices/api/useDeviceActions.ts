import { formatEnOceanId } from '../../../../util/enoceanId';
import { useAction, type ActionRequest } from '../../../hooks/useAction';
import type { CommandBody } from '../../../types/api';

export function useDeviceActions() {
  const action = useAction();
  const send = (sourceId: number, method: ActionRequest['method'], body?: unknown, suffix = '') =>
    action.mutateAsync({
      path: `/api/devices/${formatEnOceanId(sourceId)}${suffix}`,
      method,
      body,
      busyTarget: sourceId,
    });
  return {
    command: (sourceId: number, body: CommandBody) => send(sourceId, 'POST', body, '/command'),
    rename: (sourceId: number, name: string) => send(sourceId, 'PUT', { name }),
    remove: (sourceId: number) => send(sourceId, 'DELETE'),
  };
}
