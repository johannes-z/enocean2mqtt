import { deviceTransmitId, type Device } from '../../devices/types';
import { deviceId, type DeviceDiagnosticField } from './topics';
import { formatEnOceanId } from '../../util';

const bridgeDeviceId = 'eep_bridge';

export type DeviceAvailability = 'online' | 'offline';

export function deviceAvailability(device: Device): DeviceAvailability {
  return device.availability === 'online' ? 'online' : 'offline';
}

export function diagnosticValues(
  device: Device,
): Array<{ field: DeviceDiagnosticField; name: string; value: string }> {
  const transmitId = deviceTransmitId(device);
  return [
    {
      field: 'sender_id',
      name: 'Sender ID',
      value: formatEnOceanId(device.targetId),
    },
    {
      field: 'target_id',
      name: 'Target ID',
      value: transmitId === undefined ? 'None' : formatEnOceanId(transmitId),
    },
    { field: 'eep', name: 'EEP', value: device.teachIn?.eep ?? device.profileId },
  ];
}

export function deviceInfo(device: Device, model: string): Record<string, unknown> {
  return {
    identifiers: [`eep_${deviceId(device)}`],
    name: device.name,
    manufacturer: 'EnOcean',
    model,
    via_device: bridgeDeviceId,
  };
}

export function bridgeDeviceInfo(): Record<string, unknown> {
  return {
    identifiers: [bridgeDeviceId],
    name: 'Enocean2MQTT Bridge',
    manufacturer: 'Enocean2MQTT',
    model: 'Bridge',
  };
}
