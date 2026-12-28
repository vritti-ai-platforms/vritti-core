import { HttpException } from '@nestjs/common';

// Client errors that can clear on their own (auth or context glitches, timeouts, throttling): the refund is worth
// asking again, so they do not mark it failed
const TRANSIENT_CLIENT_STATUSES = new Set([401, 403, 408, 425, 429]);

// Why a refund was refused for good, or null when the failure may pass (the gateway unreachable or erroring, a
// throttle, an auth glitch) and the refund should simply be asked again
export function refusalReason(error: unknown): string | null {
  if (!(error instanceof HttpException)) return null;
  const status = error.getStatus();
  if (status < 400 || status >= 500 || TRANSIENT_CLIENT_STATUSES.has(status)) return null;
  const response = error.getResponse();
  const detail = typeof response === 'object' && response !== null ? (response as { detail?: unknown }).detail : null;
  return typeof detail === 'string' && detail ? detail : error.message;
}
