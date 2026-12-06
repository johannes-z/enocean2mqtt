import { createFileRoute } from '@tanstack/react-router';
import { Pairing } from '../../features/pairing/components/Pairing';
import { routeMetadata } from '../../config/routes';

export const Route = createFileRoute('/pairing')({
  component: Pairing,
  staticData: routeMetadata('/pairing'),
});
