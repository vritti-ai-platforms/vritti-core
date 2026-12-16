import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { orgIdFromSubject } from '@vritti/api-sdk/jetstream';

export interface ParkedEventRecord {
  seq: number;
  durable: string;
  subject: string;
  reason: string;
  deliveries: number;
  terminatedAt: string;
  body: string;
}

export class ParkedEventDto {
  @ApiProperty({ description: 'Sequence of the parked record in the EVENTS_TERMINATED stream', example: 42 })
  seq: number;

  @ApiProperty({
    description: 'Durable consumer that gave up on the event',
    example: 'commerce--ShipmentStatusConsumer_statusChanged',
  })
  consumer: string;

  @ApiProperty({ description: 'Service the consumer runs in — the durable\'s prefix before "--"', example: 'commerce' })
  consumerService: string;

  @ApiProperty({
    description: 'Subject the event was originally published on',
    example: 'org.6f1c2d3e-0000-4000-8000-000000000000.logistics.shipment.status-changed',
  })
  subject: string;

  @ApiPropertyOptional({
    description: 'Organization the event belongs to, read from its subject',
    example: '6f1c2d3e-0000-4000-8000-000000000000',
    nullable: true,
  })
  orgId: string | null;

  @ApiProperty({ description: 'Service that published the event', example: 'logistics' })
  eventService: string;

  @ApiProperty({ example: 'shipment' })
  entity: string;

  @ApiProperty({ example: 'status-changed' })
  action: string;

  @ApiProperty({
    description: 'Error of the last failed delivery, or "malformed" for a body that was not JSON',
    example: 'Order not found.',
  })
  reason: string;

  @ApiProperty({ description: 'Deliveries attempted before the consumer gave up', example: 7 })
  deliveries: number;

  @ApiProperty({ description: 'When the consumer gave up on the event', example: '2026-12-16T10:30:00.000Z' })
  parkedAt: string;

  // Creates a DTO from a parked record, leaving the event body behind
  static from(record: ParkedEventRecord): ParkedEventDto {
    const [, , eventService = '', entity = '', action = ''] = record.subject.split('.');
    const dto = new ParkedEventDto();
    dto.seq = record.seq;
    dto.consumer = record.durable;
    dto.consumerService = record.durable.split('--')[0];
    dto.subject = record.subject;
    dto.orgId = orgIdFromSubject(record.subject);
    dto.eventService = eventService;
    dto.entity = entity;
    dto.action = action;
    dto.reason = record.reason;
    dto.deliveries = record.deliveries;
    dto.parkedAt = record.terminatedAt;
    return dto;
  }
}
