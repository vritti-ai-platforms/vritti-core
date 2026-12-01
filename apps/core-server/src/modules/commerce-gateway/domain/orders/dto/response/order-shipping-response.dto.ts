import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ShipmentAddressResponseDto {
  @ApiProperty()
  name: string;

  @ApiProperty()
  phone: string;

  @ApiProperty()
  line1: string;

  @ApiPropertyOptional({ nullable: true })
  line2?: string;

  @ApiProperty()
  city: string;

  @ApiProperty()
  state: string;

  @ApiProperty()
  pincode: string;

  @ApiProperty({ example: 'IN' })
  country: string;
}

export class ShipmentEventResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ description: 'Where the parcel stood, in our words', example: 'IN_TRANSIT' })
  status: string;

  @ApiProperty({ description: "The courier's own status code", example: 'picked' })
  providerStatus: string;

  @ApiPropertyOptional({ description: "The courier's wording", nullable: true })
  providerStatusText: string | null;

  @ApiPropertyOptional({ nullable: true })
  remarks: string | null;

  @ApiPropertyOptional({ nullable: true })
  location: string | null;

  @ApiProperty({ description: 'ISO timestamp of when it happened at the courier' })
  occurredAt: string;
}

export class OrderShipmentResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ description: 'The courier account it was booked with' })
  accountId: string;

  @ApiProperty({ example: 'shadowfax' })
  providerCode: string;

  @ApiProperty({ example: 'TEST' })
  mode: string;

  @ApiProperty({
    description:
      'PICKUP_PENDING, IN_TRANSIT, OUT_FOR_DELIVERY, DELIVERED, DELIVERY_FAILED, RETURNING, RETURNED, CANCELLED or LOST',
  })
  status: string;

  @ApiPropertyOptional({ description: 'The tracking number', nullable: true })
  awbNumber: string | null;

  @ApiProperty({ example: 'PREPAID' })
  paymentMode: string;

  @ApiProperty({ description: 'Cash to collect, in minor units' })
  codAmount: string;

  @ApiProperty({ example: 800 })
  weightGrams: number;

  @ApiProperty({ type: ShipmentAddressResponseDto })
  pickupAddress: ShipmentAddressResponseDto;

  @ApiProperty({ type: ShipmentAddressResponseDto })
  deliveryAddress: ShipmentAddressResponseDto;

  @ApiPropertyOptional({ nullable: true })
  labelUrl: string | null;

  @ApiPropertyOptional({ nullable: true })
  trackingUrl: string | null;

  @ApiPropertyOptional({ description: 'What the courier said when the parcel was booked', nullable: true })
  remarks: string | null;

  @ApiPropertyOptional({ nullable: true })
  expectedDeliveryAt: string | null;

  @ApiPropertyOptional({ nullable: true })
  bookedAt: string | null;

  @ApiPropertyOptional({ nullable: true })
  cancelledAt: string | null;

  @ApiProperty()
  createdAt: string;

  @ApiProperty({ description: 'Oldest first', type: [ShipmentEventResponseDto] })
  events: ShipmentEventResponseDto[];
}

export class OrderCourierOptionDto {
  @ApiProperty()
  accountId: string;

  @ApiProperty({ example: 'shadowfax' })
  providerCode: string;

  @ApiProperty({ example: 'Shadowfax Test' })
  label: string;

  @ApiProperty({ example: 'TEST' })
  mode: string;

  @ApiPropertyOptional({ description: "The courier's logo for light backgrounds", nullable: true })
  logoLightUrl: string | null;

  @ApiPropertyOptional({ description: "The courier's logo for dark backgrounds", nullable: true })
  logoDarkUrl: string | null;
}

export class OrderShippingResponseDto {
  @ApiProperty({
    description: "The couriers enabled for the order's site with a verified account",
    type: [OrderCourierOptionDto],
  })
  couriers: OrderCourierOptionDto[];

  @ApiPropertyOptional({
    description: 'Where a courier collects the order: the site, once its address is complete',
    type: ShipmentAddressResponseDto,
    nullable: true,
  })
  pickupAddress: ShipmentAddressResponseDto | null;

  @ApiProperty({ description: "The parts of the site's address still missing", example: ['pincode'] })
  pickupMissing: string[];

  @ApiProperty({ description: 'Every shipment opened for the order, newest first', type: [OrderShipmentResponseDto] })
  shipments: OrderShipmentResponseDto[];
}

export class OrderCourierEstimateDto {
  @ApiProperty({ description: 'The courier account priced' })
  accountId: string;

  @ApiProperty({
    description:
      'ESTIMATED with a price, NOT_SERVICEABLE when the courier does not deliver to the pincode, UNAVAILABLE when it gave no price',
    example: 'ESTIMATED',
  })
  status: string;

  @ApiPropertyOptional({ description: 'The charge with its tax, in minor units', nullable: true, example: 6962 })
  amount: number | null;

  @ApiPropertyOptional({ description: 'The tax inside the charge, in minor units', nullable: true, example: 1062 })
  taxAmount: number | null;

  @ApiProperty({ example: 'INR' })
  currencyCode: string;
}

export class OrderShippingEstimatesResponseDto {
  @ApiProperty({ description: 'The weight the couriers were asked to price, in grams', example: 500 })
  weightGrams: number;

  @ApiProperty({ description: 'True when no weight was given and half a kilo was priced' })
  isDefaultWeight: boolean;

  @ApiPropertyOptional({ description: "The site's pincode, where the parcel is collected", nullable: true })
  pickupPincode: string | null;

  @ApiPropertyOptional({ description: "The order's shipment pincode", nullable: true })
  deliveryPincode: string | null;

  @ApiProperty({ description: 'COD or PREPAID', example: 'PREPAID' })
  paymentMode: string;

  @ApiProperty({
    description: 'One per courier of the site; empty while either pincode is missing',
    type: [OrderCourierEstimateDto],
  })
  estimates: OrderCourierEstimateDto[];
}
