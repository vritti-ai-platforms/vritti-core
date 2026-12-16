import { RpcException } from '@nestjs/microservices';

const TRANSIENT_CLIENT_STATUSES = new Set([401, 403, 408, 425, 429]);

// Returns the HTTP status an error carries, whether it is an HttpException or an RFC 9457 problem relayed over NATS
export function errorStatus(error: unknown): number | null {
  const cause = error instanceof RpcException ? error.getError() : error;
  if (!cause || typeof cause !== 'object') return null;
  const candidate = cause as { getStatus?: unknown; status?: unknown; statusCode?: unknown };
  if (typeof candidate.getStatus === 'function') {
    const status = (candidate.getStatus as () => unknown)();
    return typeof status === 'number' ? status : null;
  }
  if (typeof candidate.status === 'number') return candidate.status;
  if (typeof candidate.statusCode === 'number') return candidate.statusCode;
  return null;
}

// Returns true when the request was refused for good by a 4xx that cannot clear on its own, so repeating it never works
export function isDefinitiveRejection(error: unknown): boolean {
  const status = errorStatus(error);
  if (status === null) return false;
  return status >= 400 && status < 500 && !TRANSIENT_CLIENT_STATUSES.has(status);
}
