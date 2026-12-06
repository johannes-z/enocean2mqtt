import { DirectOperationModeControl } from './DirectOperationModeControl';

export type ProtocolFunctionKind = 'power' | 'speed' | 'preset';

export interface ProtocolFunctionDefinition {
  kind: ProtocolFunctionKind;
  d2Value: DirectOperationModeControl;
  preset?: string;
}

export interface ResolvedProtocolFunction extends ProtocolFunctionDefinition {
  id: string;
}

export const PROTOCOL_FUNCTIONS = {
  off: { kind: 'power', d2Value: DirectOperationModeControl.Off },
  level1: { kind: 'speed', d2Value: DirectOperationModeControl.Level1 },
  level2: { kind: 'speed', d2Value: DirectOperationModeControl.Level2 },
  level3: { kind: 'speed', d2Value: DirectOperationModeControl.Level3 },
  level4: { kind: 'speed', d2Value: DirectOperationModeControl.Level4 },
  automatic: {
    kind: 'preset',
    d2Value: DirectOperationModeControl.Automatic,
    preset: 'Automatic',
  },
  automaticOnDemand: {
    kind: 'preset',
    d2Value: DirectOperationModeControl.AutomaticOnDemand,
    preset: 'Automatic on demand',
  },
  supplyOnly: { kind: 'preset', d2Value: DirectOperationModeControl.SupplyOnly, preset: 'Supply' },
  exhaustOnly: {
    kind: 'preset',
    d2Value: DirectOperationModeControl.ExhaustOnly,
    preset: 'Exhaust',
  },
} as const satisfies Record<string, ProtocolFunctionDefinition>;

export const DEFAULT_SUPPORTED_FUNCTIONS = [
  'off',
  'level1',
  'level2',
  'level3',
  'level4',
  'automatic',
  'supplyOnly',
  'exhaustOnly',
] as const;

export function getSupportedProtocolFunctions(
  supportedFunctions: readonly string[],
): ResolvedProtocolFunction[] {
  const supported = new Set(supportedFunctions);
  return Object.entries(PROTOCOL_FUNCTIONS)
    .filter(([id]) => supported.has(id))
    .map(([id, definition]) => ({ id, ...definition }));
}

export function getProtocolFunctionByValue(value: number): ResolvedProtocolFunction | undefined {
  const match = Object.entries(PROTOCOL_FUNCTIONS).find(
    ([, definition]) => definition.d2Value === value,
  );
  return match ? { id: match[0], ...match[1] } : undefined;
}
