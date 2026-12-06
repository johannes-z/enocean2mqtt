import { createFileRoute } from '@tanstack/react-router';
import { TransportSettings } from '../../features/settings/components/TransportSettings';
import { routeMetadata } from '../../config/routes';

export const Route = createFileRoute('/settings/transport')({
  component: TransportSettings,
  staticData: routeMetadata('/settings/transport'),
});
