import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { getRequest } from '@/utils/request-context';

// The permissions the permission interceptor found enabled for a request, by the request
const enabledByRequest = new WeakMap<object, ReadonlySet<string>>();

// Keeps the caller's enabled permissions on the request, for a handler that decides by them
export function rememberEnabledPermissions(request: object, enabled: ReadonlySet<string>): void {
  enabledByRequest.set(request, enabled);
}

// The caller's enabled permissions — for a handler whose rule depends on the record as well as the code (changing a
// price that has taken effect). Resolved by the permission interceptor, so only on a route with @RequirePermission;
// empty elsewhere
export const EnabledPermissions = createParamDecorator(
  (_data: unknown, context: ExecutionContext): ReadonlySet<string> =>
    enabledByRequest.get(getRequest(context)) ?? new Set<string>(),
);
