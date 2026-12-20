import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  OUTBOUND_DELIVERY_ACTIONS,
  OUTBOUND_DELIVERY_KINDS,
  OUTBOUND_DELIVERY_SHIPMENT_STATUSES,
  OUTBOUND_DELIVERY_STATUSES,
  OUTBOUND_DELIVERY_STEPS,
} from '../../outbound-delivery-statuses';

export class OutboundDeliveryTransportDocumentResponseDto {
  @ApiProperty({ description: 'The kind of document', example: 'E-way bill' })
  name: string;

  @ApiProperty({ description: 'Document number' })
  number: string;

  @ApiProperty({ description: 'Document date' })
  date: string;
}

export class OutboundDeliveryResponseDto {
  @ApiProperty({ description: 'Delivery ID' })
  id: string;

  @ApiProperty({ description: 'Delivery number', example: 'DLV-00001' })
  deliveryNumber: string;

  @ApiProperty({ description: 'What it carries', enum: OUTBOUND_DELIVERY_KINDS })
  kind: string;

  @ApiProperty({ description: 'Where it stands at the site', enum: OUTBOUND_DELIVERY_STATUSES })
  status: string;

  @ApiPropertyOptional({
    description: 'Where it stands with whoever carries it; null when it is handed over at the counter',
    enum: OUTBOUND_DELIVERY_SHIPMENT_STATUSES,
    nullable: true,
  })
  shipmentStatus: string | null;

  @ApiProperty({ description: 'True while the order it carries is on hold' })
  onHold: boolean;

  @ApiPropertyOptional({ description: 'Why its order is on hold', nullable: true })
  holdReason: string | null;

  @ApiProperty({ description: 'Where it stands on its way, read from both statuses', enum: OUTBOUND_DELIVERY_STEPS })
  step: string;

  @ApiProperty({ description: 'What staff can do to it now', enum: OUTBOUND_DELIVERY_ACTIONS, isArray: true })
  availableActions: string[];

  @ApiPropertyOptional({ description: 'The party that receives it', nullable: true })
  partyId: string | null;

  @ApiPropertyOptional({ description: 'The site of ours it goes to; null on a sale', nullable: true })
  receivingSiteId: string | null;

  @ApiPropertyOptional({ description: 'Who receives it', nullable: true })
  shipToName: string | null;

  @ApiPropertyOptional({ description: 'Their phone', nullable: true })
  shipToPhone: string | null;

  @ApiPropertyOptional({ type: AddressDto, description: 'Where it goes', nullable: true })
  shipToAddress: AddressDto | null;

  @ApiPropertyOptional({ description: 'ISO timestamp when it left the site', nullable: true })
  goodsIssuedAt: string | null;

  @ApiPropertyOptional({ description: 'The courier booking that carried it', nullable: true })
  logisticsShipmentId: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp when the site took it back', nullable: true })
  reversedAt: string | null;

  @ApiPropertyOptional({
    type: OutboundDeliveryTransportDocumentResponseDto,
    description: 'The transport document it travels with',
    nullable: true,
  })
  transportDocument: OutboundDeliveryTransportDocumentResponseDto | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}

export class OutboundDeliveryTableRowResponseDto extends OutboundDeliveryResponseDto {
  @ApiProperty({ description: 'How many lines it carries' })
  itemCount: number;

  @ApiProperty({ description: 'How many packages it has' })
  packageCount: number;

  @ApiPropertyOptional({
    description: 'Grams across its packages; null until it has packages and every one is sealed',
    nullable: true,
  })
  packedWeightGrams: number | null;

  @ApiProperty({ description: 'The order or PO numbers it carries', type: [String] })
  sourceNumbers: string[];
}

export class OutboundDeliveryItemResponseDto {
  @ApiProperty({ description: 'Delivery line ID' })
  id: string;

  @ApiProperty({ description: 'What the line carries' })
  name: string;

  @ApiPropertyOptional({ description: 'Its code', nullable: true })
  code: string | null;

  @ApiProperty({ description: "In the order line's unit for a sale, in the item's stock unit to one of our sites" })
  quantity: number;

  @ApiProperty({ description: 'How many have stock set aside' })
  allocatedQuantity: number;

  @ApiProperty({ description: 'How many are packed to go' })
  fulfilledQuantity: number;

  @ApiPropertyOptional({ description: 'The order line it carries', nullable: true })
  orderItemId: string | null;

  @ApiPropertyOptional({ description: 'The PO line it carries', nullable: true })
  purchaseOrderItemId: string | null;

  @ApiPropertyOptional({ description: 'The order it is for', nullable: true })
  orderId: string | null;

  @ApiPropertyOptional({ description: 'That order’s number', nullable: true })
  orderNumber: string | null;

  @ApiPropertyOptional({ description: 'The PO it is for', nullable: true })
  purchaseOrderId: string | null;

  @ApiPropertyOptional({ description: 'That PO’s number', nullable: true })
  poNumber: string | null;
}

export class OutboundDeliverySaleResponseDto {
  @ApiProperty({ description: 'The order the sale carries' })
  orderId: string;

  @ApiProperty({ description: 'Its number', example: 'ORD-00042' })
  orderNumber: string;

  @ApiProperty({ description: 'Where the order came from', example: 'ONLINE' })
  channel: string;

  @ApiPropertyOptional({ description: 'Where its money stands', example: 'COD', nullable: true })
  paymentStatus: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'The order total, collected at the door when paid by cash' })
  total: CurrencyAmountDto;

  @ApiProperty({ description: 'True when a payment landed after the checkout was cancelled' })
  needsReview: boolean;
}

export class OutboundDeliveryDetailResponseDto extends OutboundDeliveryResponseDto {
  @ApiProperty({ type: [OutboundDeliveryItemResponseDto], description: 'Its lines' })
  items: OutboundDeliveryItemResponseDto[];

  @ApiPropertyOptional({
    type: OutboundDeliverySaleResponseDto,
    description: 'The order a sale carries; null on an outbound delivery to one of our sites',
    nullable: true,
  })
  sale: OutboundDeliverySaleResponseDto | null;
}

export class OutboundDeliveryTableResponseDto extends TableResponseDto<OutboundDeliveryTableRowResponseDto> {
  @ApiProperty({ type: [OutboundDeliveryTableRowResponseDto] })
  declare result: OutboundDeliveryTableRowResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}

export class OutboundDeliveryCountsResponseDto {
  @ApiProperty({ description: 'Deliveries waiting to be packed' })
  waiting: number;

  @ApiProperty({ description: 'Deliveries being packed' })
  packing: number;

  @ApiProperty({ description: 'Deliveries packed and waiting for their pickup' })
  readyForPickup: number;

  @ApiProperty({ description: 'Deliveries that left' })
  shipped: number;
}
