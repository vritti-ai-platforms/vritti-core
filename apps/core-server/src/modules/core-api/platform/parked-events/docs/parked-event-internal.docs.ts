import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiHeader, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InternalTablePageDto } from '@/common/dto/request/internal-table-page.dto';
import { ParkedEventDetailDto } from '../dto/entity/parked-event-detail.dto';
import { ParkedEventsCountResponseDto } from '../dto/response/parked-events-count-response.dto';
import { ParkedEventsPageResponseDto } from '../dto/response/parked-events-page-response.dto';

const SEQ = ApiParam({ name: 'seq', type: Number, description: 'Sequence of the parked record in EVENTS_TERMINATED' });
const SIGNATURE_HEADERS = [
  ApiHeader({ name: 'x-timestamp', description: 'Unix seconds when the request was signed', required: true }),
  ApiHeader({
    name: 'x-signature',
    description: 'Ed25519 signature of the canonical request (base64)',
    required: true,
  }),
];
const UNAUTHORIZED = ApiResponse({ status: 401, description: 'Invalid or missing request signature.' });
const NOT_FOUND = ApiResponse({ status: 404, description: 'Parked event not found.' });
const STREAM_OFF = ApiResponse({ status: 503, description: 'JetStream is turned off on this deployment.' });

export function ApiReplayParkedEventInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Replay a parked event',
      description:
        'Republishes the original event to its original subject, so every consumer filtering on that subject receives it again, then removes the parked record. When the publish fails the record stays parked.',
    }),
    ...SIGNATURE_HEADERS,
    SEQ,
    ApiResponse({ status: 200, description: 'Event replayed.', type: SuccessResponseDto }),
    ApiResponse({ status: 400, description: 'The record names no subject on the event stream.' }),
    UNAUTHORIZED,
    NOT_FOUND,
    ApiResponse({ status: 503, description: 'The event stream did not accept the event, or JetStream is off.' }),
  );
}

export function ApiFindParkedEventByIdInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Get a parked event',
      description: 'One parked event with its original envelope, which can hold customer data.',
    }),
    ...SIGNATURE_HEADERS,
    SEQ,
    ApiResponse({ status: 200, description: 'Parked event retrieved.', type: ParkedEventDetailDto }),
    UNAUTHORIZED,
    NOT_FOUND,
    STREAM_OFF,
  );
}

export function ApiFindForTableParkedEventsInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Parked events table',
      description:
        "Resolves one page of the deployment's parked events — events a consumer gave up on after its last retry — from the page request cloud sends. Filters on consumer, consumerService, eventService and orgId; searches consumer, subject and reason; sorts by parkedAt (newest first by default) or consumer. Bodies are never included.",
    }),
    ...SIGNATURE_HEADERS,
    ApiBody({ type: InternalTablePageDto }),
    ApiResponse({ status: 200, description: 'Parked events page retrieved.', type: ParkedEventsPageResponseDto }),
    ApiResponse({ status: 400, description: 'Invalid table page request.' }),
    UNAUTHORIZED,
    STREAM_OFF,
  );
}

export function ApiFindParkedEventsCountInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Count parked events',
      description: 'How many parked events the deployment holds.',
    }),
    ...SIGNATURE_HEADERS,
    ApiResponse({ status: 200, description: 'Parked events counted.', type: ParkedEventsCountResponseDto }),
    UNAUTHORIZED,
    STREAM_OFF,
  );
}

export function ApiDeleteParkedEventInternal() {
  return applyDecorators(
    ApiOperation({
      summary: 'Dismiss a parked event',
      description: 'Removes the parked record without replaying the event.',
    }),
    ...SIGNATURE_HEADERS,
    SEQ,
    ApiResponse({ status: 200, description: 'Event dismissed.', type: SuccessResponseDto }),
    UNAUTHORIZED,
    NOT_FOUND,
    STREAM_OFF,
  );
}
