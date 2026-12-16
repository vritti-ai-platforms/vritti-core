import { ConflictException } from '@vritti/api-sdk/exceptions';

const PG_REFERENCED_ROW_CODES: ReadonlySet<string> = new Set(['23503', '23001']);

// Builds the 409 for a gateway payout accounts still pay out through
export function gatewayInUse(who: string): ConflictException {
  return new ConflictException({
    label: 'Gateway In Use',
    detail: `${who} Remove those payout accounts before deleting it.`,
  });
}

// Detects a Postgres foreign-key violation, however deep the driver wrapped it
export function isForeignKeyViolation(error: unknown, depth = 0): boolean {
  if (!error || typeof error !== 'object' || depth > 5) return false;
  const candidate = error as { code?: unknown; cause?: unknown };
  if (typeof candidate.code === 'string' && PG_REFERENCED_ROW_CODES.has(candidate.code)) return true;
  return isForeignKeyViolation(candidate.cause, depth + 1);
}
