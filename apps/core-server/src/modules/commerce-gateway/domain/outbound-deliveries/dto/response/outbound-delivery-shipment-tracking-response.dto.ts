import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ShipmentEventResponseDto } from './outbound-delivery-shipping-response.dto';

export class OutboundDeliveryShipmentTrackingPackageResponseDto {
  @ApiPropertyOptional({
    description: 'The order package it carries; null for a shipment without packages recorded',
    type: String,
    nullable: true,
  })
  packageId: string | null;

  @ApiProperty({ description: 'The package’s number within the order, from 1', example: 1 })
  sequence: number;

  @ApiPropertyOptional({ description: 'The package’s own tracking number', type: String, nullable: true })
  awbNumber: string | null;

  @ApiProperty({
    description:
      'Where this package stands: PICKUP_PENDING, IN_TRANSIT, OUT_FOR_DELIVERY, DELIVERED, DELIVERY_FAILED, RETURNING, RETURNED, CANCELLED or LOST',
    example: 'IN_TRANSIT',
  })
  status: string;

  @ApiProperty({
    description: 'What the courier listed for this package just now, oldest first; empty when it was not reached',
    type: [ShipmentEventResponseDto],
  })
  events: ShipmentEventResponseDto[];
}

export class OutboundDeliveryShipmentTrackingResponseDto {
  @ApiProperty()
  shipmentId: string;

  @ApiProperty({
    description:
      'True when the courier answered just now; false when it could not be reached, and no package has events then',
  })
  live: boolean;

  @ApiProperty({ description: 'ISO timestamp of this check' })
  checkedAt: string;

  @ApiProperty({
    description:
      'Where the shipment stands after this check: PICKUP_PENDING, IN_TRANSIT, OUT_FOR_DELIVERY, DELIVERED, DELIVERY_FAILED, RETURNING, RETURNED, CANCELLED or LOST',
    example: 'IN_TRANSIT',
  })
  status: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  expectedDeliveryAt: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp of the first package pickup', type: String, nullable: true })
  pickedUpAt: string | null;

  @ApiPropertyOptional({
    description: 'ISO timestamp of when the last package was delivered',
    type: String,
    nullable: true,
  })
  deliveredAt: string | null;

  @ApiPropertyOptional({
    description: 'ISO timestamp of the last update the courier sent us about this shipment; null when none came yet',
    type: String,
    nullable: true,
  })
  lastCourierUpdateAt: string | null;

  @ApiProperty({
    description: 'One per package, by sequence; a single entry for a shipment without packages recorded',
    type: [OutboundDeliveryShipmentTrackingPackageResponseDto],
  })
  packages: OutboundDeliveryShipmentTrackingPackageResponseDto[];
}

export class OutboundDeliveryShipmentLabelResponseDto {
  @ApiPropertyOptional({
    description: 'The order package it carries; null for a shipment without packages recorded',
    type: String,
    nullable: true,
  })
  packageId: string | null;

  @ApiProperty({ description: 'The package’s number within the order, from 1', example: 1 })
  sequence: number;

  @ApiProperty({ description: 'The tracking number the label is for' })
  awbNumber: string;

  @ApiProperty({ description: 'Where the printable label is read from' })
  url: string;
}

export class OutboundDeliveryShipmentLabelsResponseDto {
  @ApiProperty({ description: 'One per package, by sequence', type: [OutboundDeliveryShipmentLabelResponseDto] })
  labels: OutboundDeliveryShipmentLabelResponseDto[];
}
