import { createFileRoute } from '@tanstack/react-router';
import { Devices } from '../../features/devices/components/Devices';
import { routeMetadata } from '../../config/routes';

export const Route = createFileRoute('/devices')({
  component: Devices,
  staticData: routeMetadata('/devices'),
});
