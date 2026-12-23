import { sanitizeImportedState } from './storage';
import type { IntakeFormInputs } from '../types/afsw';

const MAX_ENCODED_HASH_LENGTH = 8192;

function toBase64Url(jsonText: string): string {
  const bytes = new TextEncoder().encode(jsonText);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): string {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Encodes strictly non-PII intake inputs into a compact URL hash (#data=<base64>).
 */
export function encodeIntakeToHash(inputs: IntakeFormInputs): string {
  const nonPiiPayload: IntakeFormInputs = {
    track: inputs.track,
    mode: inputs.mode,
    pullups: inputs.pullups,
    situps: inputs.situps,
    pushups: inputs.pushups,
    runTime: inputs.runTime.trim(),
    swimTime: inputs.swimTime ? inputs.swimTime.trim() : null,
    uwStatus: inputs.uwStatus,
    age: inputs.age,
    sex: inputs.sex,
    heightFt: inputs.heightFt,
    heightIn: inputs.heightIn,
    weightLbs: inputs.weightLbs,
    waistIn: inputs.waistIn,
    weeklyDays: inputs.weeklyDays,
    equipment: inputs.equipment,
    poolDays: inputs.poolDays,
    impactLevel: inputs.impactLevel,
    impactYears: inputs.impactYears,
    priorInjury12m: Boolean(inputs.priorInjury12m),
    dftTargets: { ...inputs.dftTargets },
    nextIftDate: inputs.nextIftDate,
    shipDate: inputs.shipDate,
  };
  return `#data=${toBase64Url(JSON.stringify(nonPiiPayload))}`;
}

export function buildPreFilledShareUrl(
  inputs: IntakeFormInputs,
  currentHref?: string,
): string {
  const baseHref = (currentHref ?? window.location.href).split('#')[0];
  return `${baseHref}${encodeIntakeToHash(inputs)}`;
}

/**
 * Safely decodes `#data=<base64>` from a URL hash and sanitizes all fields.
 * Returns null if no `#data=` parameter exists or if payload is malformed.
 */
export function decodeIntakeFromHash(hash: string): IntakeFormInputs | null {
  if (!hash || typeof hash !== 'string') return null;
  const trimmed = hash.trim();
  const match = trimmed.match(/^#?(?:.*&)?data=([A-Za-z0-9+/_=-]+)(?:&.*)?$/);
  if (!match) return null;

  const rawEncoded = match[1];
  if (!rawEncoded || rawEncoded.length > MAX_ENCODED_HASH_LENGTH) return null;

  try {
    const jsonText = fromBase64Url(rawEncoded);
    const parsed: unknown = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') return null;
    const sanitized = sanitizeImportedState({ inputs: parsed });
    return sanitized ? sanitized.inputs : null;
  } catch {
    return null;
  }
}
