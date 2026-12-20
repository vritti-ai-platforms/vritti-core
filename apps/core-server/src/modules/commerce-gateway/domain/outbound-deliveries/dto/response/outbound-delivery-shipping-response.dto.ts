import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class ShipmentAddressResponseDto {
  @ApiProperty({ description: 'Who hands over or receives the parcel there' })
  name: string;

  @ApiProperty()
  phone: string;

  @ApiProperty({ type: AddressDto })
  address: AddressDto;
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

  @ApiPropertyOptional({
    description: 'The number of the package the update is about; null for a shipment without packages recorded',
    type: Number,
    nullable: true,
    example: 1,
  })
  packageSequence: number | null;
}

export class OutboundDeliveryShipmentPackageResponseDto {
  @ApiProperty({ description: 'Shipment package ID' })
  id: string;

  @ApiProperty({ description: 'The package it carries' })
  packageId: string;

  @ApiProperty({ description: 'The package’s number within the order, from 1', example: 1 })
  sequence: number;

  @ApiPropertyOptional({ description: 'The package’s own tracking number', type: String, nullable: true })
  awbNumber: string | null;

  @ApiProperty({ description: 'What the package weighs, in grams', example: 800 })
  weightGrams: number;

  @ApiPropertyOptional({ description: 'Length in whole cm', type: Number, nullable: true })
  lengthCm: number | null;

  @ApiPropertyOptional({ description: 'Width in whole cm', type: Number, nullable: true })
  widthCm: number | null;

  @ApiPropertyOptional({ description: 'Height in whole cm', type: Number, nullable: true })
  heightCm: number | null;

  @ApiProperty({
    description: 'The greater of the weight and the volumetric weight, in grams',
    example: 1200,
  })
  chargedWeightGrams: number;

  @ApiProperty({
    description:
      'Where this package stands: PICKUP_PENDING, IN_TRANSIT, OUT_FOR_DELIVERY, DELIVERED, DELIVERY_FAILED, RETURNING, RETURNED, CANCELLED or LOST',
    example: 'PICKUP_PENDING',
  })
  status: string;

  @ApiPropertyOptional({
    description: 'ISO timestamp of the courier update the status comes from; null before the first one',
    type: String,
    nullable: true,
  })
  statusAt: string | null;
}

export class OutboundDeliveryShipmentResponseDto {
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

  @ApiPropertyOptional({
    description: 'Our reference for the booking, which the courier keeps as its client order id',
    type: String,
    nullable: true,
    example: 'ORD-00066-1',
  })
  clientOrderId: string | null;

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

  @ApiPropertyOptional({
    description: "The courier's estimate at booking with its tax, in major units; null when it gave no price",
    type: () => CurrencyAmountDto,
    nullable: true,
    example: { currency: 'INR', value: '69.62' },
  })
  charge: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    description: 'The tax inside the charge, in major units; null when unknown',
    type: () => CurrencyAmountDto,
    nullable: true,
    example: { currency: 'INR', value: '10.62' },
  })
  chargeTax: CurrencyAmountDto | null;

  @ApiPropertyOptional({ nullable: true })
  bookedAt: string | null;

  @ApiPropertyOptional({
    description: 'ISO timestamp of the first package pickup',
    type: String,
    nullable: true,
  })
  pickedUpAt: string | null;

  @ApiPropertyOptional({
    description: 'ISO timestamp of when the last package was delivered',
    type: String,
    nullable: true,
  })
  deliveredAt: string | null;

  @ApiPropertyOptional({ nullable: true })
  cancelledAt: string | null;

  @ApiProperty()
  createdAt: string;

  @ApiPropertyOptional({
    description: 'ISO timestamp of the last update the courier sent us about this shipment; null when none came yet',
    type: String,
    nullable: true,
  })
  lastCourierUpdateAt: string | null;

  @ApiProperty({ description: 'Oldest first', type: [ShipmentEventResponseDto] })
  events: ShipmentEventResponseDto[];

  @ApiProperty({
    description: 'The packages it carries, by sequence; empty for a shipment booked before packages were recorded',
    type: [OutboundDeliveryShipmentPackageResponseDto],
  })
  packages: OutboundDeliveryShipmentPackageResponseDto[];
}

export class OutboundDeliveryCourierOptionDto {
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

export class OutboundDeliveryShippingResponseDto {
  @ApiProperty({
    description: "The couriers enabled for the outbound delivery's site with a verified account",
    type: [OutboundDeliveryCourierOptionDto],
  })
  couriers: OutboundDeliveryCourierOptionDto[];

  @ApiPropertyOptional({
    description: 'Where a courier collects the outbound delivery: the site, once its address is complete',
    type: ShipmentAddressResponseDto,
    nullable: true,
  })
  pickupAddress: ShipmentAddressResponseDto | null;

  @ApiProperty({ description: "The parts of the site's address still missing", example: ['postal code'] })
  pickupMissing: string[];

  @ApiProperty({
    description: 'Every shipment opened for the outbound delivery, newest first',
    type: [OutboundDeliveryShipmentResponseDto],
  })
  shipments: OutboundDeliveryShipmentResponseDto[];
}

export class OutboundDeliveryShippingPackageDto {
  @ApiProperty({ description: 'Order package ID' })
  id: string;

  @ApiProperty({ description: 'The package’s number within the order, from 1', example: 1 })
  sequence: number;

  @ApiProperty({ description: 'What the package weighs, in grams', example: 800 })
  weightGrams: number;

  @ApiPropertyOptional({ description: 'Length in whole cm, rounded up', type: Number, nullable: true })
  lengthCm: number | null;

  @ApiPropertyOptional({ description: 'Width in whole cm, rounded up', type: Number, nullable: true })
  widthCm: number | null;

  @ApiPropertyOptional({ description: 'Height in whole cm, rounded up', type: Number, nullable: true })
  heightCm: number | null;
}

export class OutboundDeliveryCourierEstimateLineDto {
  @ApiPropertyOptional({
    description: 'The package the line prices; null when every package is priced together',
    type: String,
    nullable: true,
  })
  packageId: string | null;

  @ApiPropertyOptional({ description: 'That package’s number within the order', type: Number, nullable: true })
  sequence: number | null;

  @ApiProperty({ description: 'The weight the courier was asked to price, in grams', example: 1200 })
  chargedWeightGrams: number;

  @ApiPropertyOptional({
    description: 'The freight without its tax, in minor units; null when the courier gave no price',
    type: Number,
    nullable: true,
    example: 5900,
  })
  amount: number | null;
}

export class OutboundDeliveryCourierEstimateDto {
  @ApiProperty({ description: 'The courier account priced' })
  accountId: string;

  @ApiProperty({
    description:
      'ESTIMATED with a price, NOT_SERVICEABLE when the courier does not pick up from the site postal code or deliver to the outbound delivery postal code, UNAVAILABLE when it gave no price',
    enum: ['ESTIMATED', 'UNAVAILABLE', 'NOT_SERVICEABLE'],
    example: 'ESTIMATED',
  })
  status: string;

  @ApiPropertyOptional({
    description: 'The charge with its tax, in minor units; the sum over the packages when each is priced on its own',
    type: Number,
    nullable: true,
    example: 6962,
  })
  amount: number | null;

  @ApiPropertyOptional({
    description: 'The tax inside the charge, in minor units; null when any part of it is unknown',
    type: Number,
    nullable: true,
    example: 1062,
  })
  taxAmount: number | null;

  @ApiProperty({ example: 'INR' })
  currencyCode: string;

  @ApiProperty({
    description: 'How the account prices several packages',
    enum: ['PER_PACKAGE', 'TOTAL_WEIGHT'],
    example: 'PER_PACKAGE',
  })
  pricingBasis: string;

  @ApiProperty({
    description: 'The account’s volumetric divisor the charged weights were worked out with',
    example: 5000,
  })
  volumetricDivisor: number;

  @ApiProperty({ description: 'How many packages were priced', example: 2 })
  packageCount: number;

  @ApiProperty({ description: 'The sum of the packages’ charged weights, in grams', example: 6500 })
  chargedWeightGrams: number;

  @ApiProperty({
    description: 'MULTI_PACKAGE when the outbound delivery has more than one package',
    enum: ['SINGLE', 'MULTI_PACKAGE'],
    example: 'SINGLE',
  })
  bookingKind: string;

  @ApiProperty({ description: 'Whether the outbound delivery can be booked with this courier' })
  bookable: boolean;

  @ApiPropertyOptional({ description: 'Why it cannot be booked, as a sentence', type: String, nullable: true })
  notBookableReason: string | null;

  @ApiProperty({
    description: 'The freight lines: one per package when each is priced on its own, one for all of them otherwise',
    type: [OutboundDeliveryCourierEstimateLineDto],
  })
  lines: OutboundDeliveryCourierEstimateLineDto[];
}

export class OutboundDeliveryShippingEstimatesResponseDto {
  @ApiPropertyOptional({
    description: "The site's postal code, where the parcel is collected",
    type: String,
    nullable: true,
  })
  pickupPostalCode: string | null;

  @ApiPropertyOptional({ description: "The outbound delivery's postal code", type: String, nullable: true })
  deliveryPostalCode: string | null;

  @ApiProperty({ description: 'COD or PREPAID', example: 'PREPAID' })
  paymentMode: string;

  @ApiProperty({
    description: 'The outbound delivery’s sealed packages, by sequence',
    type: [OutboundDeliveryShippingPackageDto],
  })
  packages: OutboundDeliveryShippingPackageDto[];

  @ApiProperty({ description: 'How many of the outbound delivery’s packages are not sealed yet', example: 0 })
  unsealedCount: number;

  @ApiProperty({
    description:
      'One per courier of the site; empty while either postal code is missing, a package is unsealed or the outbound delivery has no packages',
    type: [OutboundDeliveryCourierEstimateDto],
  })
  estimates: OutboundDeliveryCourierEstimateDto[];
}
