import { createHash } from 'node:crypto';

// Parses a webhook body as a JSON object; anything else reads as no object at all
export function parseJsonObject(rawBody: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(rawBody);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Reads a field as trimmed text; a number is read as its digits, anything else and a blank as nothing
export function readText(source: Record<string, unknown>, key: string): string | null {
  const value = source[key];
  if (typeof value === 'number') return String(value);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

// Cuts text to a column's length
export function clip(value: string | null, max: number): string | null {
  return value === null ? null : value.slice(0, max);
}

// A short fingerprint of some content, for a dedupe key
export function fingerprint(content: string): string {
  return createHash('sha256').update(content).digest('hex').slice(0, 32);
}
