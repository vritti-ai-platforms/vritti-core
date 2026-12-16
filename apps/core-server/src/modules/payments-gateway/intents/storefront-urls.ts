import { allowedOriginOf, effectiveOrigins, parseStorefrontUrl } from '@domain/app/allowed-origins';
import type { Logger } from '@nestjs/common';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { App } from '@/db/schema';

export interface StorefrontUrls {
  returnUrl?: string;
  checkoutUrl?: string;
}

// Returns the storefront urls a hosted checkout may redirect to, refusing one whose origin the calling app does not allow
export function requireAllowedStorefrontUrls(
  app: App | undefined,
  appId: string,
  input: StorefrontUrls,
  logger: Logger,
): StorefrontUrls {
  const allowedOrigins = app ? effectiveOrigins(app) : [];
  for (const field of ['returnUrl', 'checkoutUrl'] as const) {
    const value = input[field];
    if (value && !allowedOriginOf(value, allowedOrigins)) {
      const origin = parseStorefrontUrl(value)?.origin ?? originForMessage(value);
      logger.warn(`Refused ${field} for app ${appId} — origin ${origin} is not allowed`);
      throw new BadRequestException({
        label: 'Return URL Not Allowed',
        detail: `${origin} is not an allowed origin for this app. Add it to the app's allowed origins in Vritti Cloud.`,
        errors: [{ field, message: `Origin ${origin} is not allowed` }],
      });
    }
  }
  return {
    ...(input.returnUrl ? { returnUrl: input.returnUrl } : {}),
    ...(input.checkoutUrl ? { checkoutUrl: input.checkoutUrl } : {}),
  };
}

// Names the origin of a refused URL in an error without echoing the whole URL back
function originForMessage(value: string): string {
  try {
    return new URL(value).origin;
  } catch {
    return 'That URL';
  }
}
