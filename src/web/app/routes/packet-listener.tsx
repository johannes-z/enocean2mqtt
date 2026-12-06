import { createFileRoute } from '@tanstack/react-router';
import { PacketListener } from '../../features/packet-listener/components/PacketListener';
import { routeMetadata } from '../../config/routes';

export const Route = createFileRoute('/packet-listener')({
  component: PacketListener,
  staticData: routeMetadata('/packet-listener'),
});
