import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { getRequest } from '@/utils/request-context';

// Extracts salesOrganizationId from request.auth (set via the x-so-id header in onAuthenticated)
export const SalesOrgId = createParamDecorator((_data: unknown, ctx: ExecutionContext): string | undefined => {
  return getRequest(ctx).auth?.salesOrganizationId;
});
