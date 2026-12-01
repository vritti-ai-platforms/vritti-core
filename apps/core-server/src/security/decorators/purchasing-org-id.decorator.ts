import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { getRequest } from '@/utils/request-context';

// Extracts purchasingOrganizationId from request.auth (set via the x-po-id header in onAuthenticated)
export const PurchasingOrgId = createParamDecorator((_data: unknown, ctx: ExecutionContext): string | undefined => {
  return getRequest(ctx).auth?.purchasingOrganizationId;
});
