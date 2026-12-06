import { createFileRoute } from '@tanstack/react-router';
import { HomeAssistantSettings } from '../../features/settings/components/HomeAssistantSettings';
import { routeMetadata } from '../../config/routes';

export const Route = createFileRoute('/settings/homeassistant')({
  component: HomeAssistantSettings,
  staticData: routeMetadata('/settings/homeassistant'),
});
