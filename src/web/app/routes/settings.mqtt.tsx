import { createFileRoute } from '@tanstack/react-router';
import { MqttSettings } from '../../features/settings/components/MqttSettings';
import { routeMetadata } from '../../config/routes';

export const Route = createFileRoute('/settings/mqtt')({
  component: MqttSettings,
  staticData: routeMetadata('/settings/mqtt'),
});
