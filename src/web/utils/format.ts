import { formatEnOceanId } from '../../util/enoceanId';

export function formatTargetId(targetId: number): string {
  return `0x${formatEnOceanId(targetId).toUpperCase()}`;
}

export function formatLastSeen(lastSeen?: string): string {
  if (!lastSeen) return 'N/A';
  const date = new Date(lastSeen);
  return Number.isNaN(date.getTime()) ? lastSeen : date.toLocaleString();
}
