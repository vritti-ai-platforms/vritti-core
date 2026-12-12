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

const logger = new Logger('DelhiveryError');

// What Delhivery sends with a refused call. Most endpoints answer JSON whose fields vary; a rejected token is answered
// with the plain text "Login or API Key Required"
export interface DelhiveryErrorBody {
  error?: string;
  rmk?: string;
  message?: string;
  detail?: string;
}

export interface DelhiveryErrorContext {
  detail: string;
  // The form field the token is entered on, when the call is a credential probe — a rejected token then lands
  // inline on that field rather than as a page-level alert
  credentialField?: string;
  secret?: string;
}

const CREDENTIALS_REJECTED_DETAIL =
  'Delhivery rejected the API token stored for this account. Check the token and whether it belongs to the test or the live system, then save it again.';

// Rethrows a failed Delhivery call as an RFC 9457 problem. The token belongs to the merchant, so an auth failure is
// theirs to fix and surfaces as a 400 — never a 401, which the web client would read as its own session expiring.
// Only the status and Delhivery's message are logged; the request config (which carries the token) is never touched.
export function rethrowDelhiveryError(error: unknown, context: DelhiveryErrorContext): never {
  if (!isAxiosError(error)) {
    throw error instanceof Error && !context.secret
      ? error
      : new InternalServerErrorException('Logistics provider request failed.');
  }

  const status = error.response?.status;

  // No response at all — connection refused, DNS failure, or timeout
  if (status === undefined) {
    throw new ServiceUnavailableException({ label: 'Provider Unreachable', detail: context.detail });
  }

  const reason = withoutSecret(readReason(error.response?.data), context.secret);
  logger.warn(`Delhivery ${status} :: ${reason ?? ''}`.trim());

  switch (status) {
    case 401:
    case 403:
      throw new BadRequestException({
        label: 'Provider Rejected Credentials',
        detail: CREDENTIALS_REJECTED_DETAIL,
        ...(context.credentialField
          ? { errors: [{ field: context.credentialField, message: 'Rejected by Delhivery' }] }
          : {}),
      });
    case 404:
      throw new NotFoundException('Not found at the logistics provider.');
    case 429:
      throw new TooManyRequestsException({
        label: 'Provider Rate Limited',
        detail: 'Delhivery is throttling requests for this account. Please try again shortly.',
      });
    default:
      if (status >= 400 && status < 500) {
        throw new BadRequestException({
          label: 'Provider Rejected Request',
          detail: reason ?? context.detail,
        });
      }
      throw new BadGatewayException({
        label: 'Provider Error',
        detail: 'Delhivery could not process the request. Please try again.',
      });
  }
}

// Blanks a secret the request carried in its URL out of wording Delhivery sent back
function withoutSecret(reason: string | undefined, secret: string | undefined): string | undefined {
  return reason && secret ? reason.split(secret).join('***') : reason;
}

// Reads Delhivery's own wording out of a JSON body; a plain-text or HTML body carries nothing worth showing
function readReason(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const upstream = body as DelhiveryErrorBody;
  const reason = upstream.error ?? upstream.rmk ?? upstream.detail ?? upstream.message;
  return typeof reason === 'string' && reason ? reason : undefined;
}
