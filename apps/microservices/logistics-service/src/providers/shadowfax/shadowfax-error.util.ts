import { Logger } from '@nestjs/common';
import {
  BadGatewayException,
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
  ServiceUnavailableException,
  TooManyRequestsException,
} from '@vritti/api-sdk/exceptions';
import { isAxiosError } from 'axios';

const logger = new Logger('ShadowfaxError');

// What Shadowfax sends with a refused call; the fields vary by endpoint, so every one is optional
export interface ShadowfaxErrorBody {
  message?: string;
  errors?: string;
  detail?: string;
  // The order endpoints' wording, e.g. a cancel refused while the order is still being processed
  responseMsg?: string;
}

export interface ShadowfaxErrorContext {
  detail: string;
  // The form field the token is entered on, when the call is a credential probe — a rejected token then lands
  // inline on that field rather than as a page-level alert
  credentialField?: string;
}

const CREDENTIALS_REJECTED_DETAIL =
  'Shadowfax rejected the API token stored for this account. Check the token and whether it belongs to the test or the live system, then save it again.';

// Rethrows a failed Shadowfax call as an RFC 9457 problem. The token belongs to the merchant, so an auth failure is
// theirs to fix and surfaces as a 400 — never a 401, which the web client would read as its own session expiring.
// Only the status and Shadowfax's message are logged; the request config (which carries the token) is never touched.
export function rethrowShadowfaxError(error: unknown, context: ShadowfaxErrorContext): never {
  if (!isAxiosError(error)) {
    throw error instanceof Error ? error : new InternalServerErrorException('Logistics provider request failed.');
  }

  const status = error.response?.status;

  // No response at all — connection refused, DNS failure, or timeout
  if (status === undefined) {
    throw new ServiceUnavailableException({ label: 'Provider Unreachable', detail: context.detail });
  }

  const upstream = error.response?.data as ShadowfaxErrorBody | undefined;
  const reason = upstream?.errors ?? upstream?.detail ?? upstream?.message ?? upstream?.responseMsg;
  logger.warn(`Shadowfax ${status} :: ${typeof reason === 'string' ? reason : ''}`.trim());

  switch (status) {
    case 401:
    case 403:
      throw new BadRequestException({
        label: 'Provider Rejected Credentials',
        detail: CREDENTIALS_REJECTED_DETAIL,
        ...(context.credentialField
          ? { errors: [{ field: context.credentialField, message: 'Rejected by Shadowfax' }] }
          : {}),
      });
    case 404:
      throw new NotFoundException('Not found at the logistics provider.');
    case 429:
      throw new TooManyRequestsException({
        label: 'Provider Rate Limited',
        detail: 'Shadowfax is throttling requests for this account. Please try again shortly.',
      });
    default:
      if (status >= 400 && status < 500) {
        throw new BadRequestException({
          label: 'Provider Rejected Request',
          detail: typeof reason === 'string' && reason ? reason : context.detail,
        });
      }
      throw new BadGatewayException({
        label: 'Provider Error',
        detail: 'Shadowfax could not process the request. Please try again.',
      });
  }
}
