import { useState } from 'react';
import { formatEnOceanId } from '../../../../util/enoceanId';
import { useAction } from '../../../hooks/useAction';
import { useSnapshot } from '../../../hooks/useSnapshot';
import type { SettingsFormMessage } from '../../../types/api';

export function usePairingChannel() {
  const { devices, pairing } = useSnapshot();
  const action = useAction();
  const [request, setRequest] = useState<{ sourceId: number; sending: boolean } | null>(null);

  function pair(sourceId: number): void {
    setRequest({ sourceId, sending: true });
    action.mutateAsync({ path: '/api/pairing/transmit', body: { sourceId } }).then(
      () => setRequest({ sourceId, sending: false }),
      // The layout's action error banner reports the failure.
      () => setRequest(null),
    );
  }

  const paired = request !== null && devices.some((device) => device.sourceId === request.sourceId);
  const sourceId =
    request && !paired && (request.sending || pairing.active) ? request.sourceId : null;
  const message: SettingsFormMessage = {
    error: false,
    text: paired
      ? `Device paired on ${formatEnOceanId(request.sourceId)}.`
      : sourceId !== null
        ? `Pairing on ${formatEnOceanId(sourceId)}...`
        : request
          ? 'Pairing session ended.'
          : '',
  };
  return { sourceId, message, pair };
}
