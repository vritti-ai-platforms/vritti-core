import { DisplayUomQuantityResponseDto } from '@commerce/uom/dto/response/display-uom-quantity-response.dto';
import { ApiProperty } from '@nestjs/swagger';

export class SiteStockLocationDisplayResponseDto {
  @ApiProperty({ description: 'Location ID, as in the stock row’s locations' })
  locationId: string;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, description: 'The stock at the location' })
  quantity: DisplayUomQuantityResponseDto;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    description: 'The stock at the location and at every location after it, which holds less',
  })
  withSmaller: DisplayUomQuantityResponseDto;
}

export class SiteStockDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  onHand: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  safetyStock: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  reorderPoint: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  maxStock: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description: 'How far the stock on hand is from the safety stock, either way',
  })
  safetyStockGap: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description: 'How far the stock on hand is from the reorder point, either way',
  })
  reorderPointGap: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description: 'How far the stock on hand is from the maximum stock, either way',
  })
  maxStockGap: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: [SiteStockLocationDisplayResponseDto],
    description: 'Each location holding the stock, largest first',
  })
  locations: SiteStockLocationDisplayResponseDto[];

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description:
      'On its way to the site on stock transfers already issued — part of incomingTransfer, never on hand; null where the site does not carry the item',
  })
  inTransit: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description: 'Open on purchase orders and not yet received; null where the site does not carry the item',
  })
  onPo: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description: "Still only requested on the site's open purchases; null where the site does not carry the item",
  })
  requested: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description:
      'Still coming to the site on draft and requested stock transfers, in transit included; null where the site does not carry the item',
  })
  incomingTransfer: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description:
      'On purchase orders, requested and still coming on stock transfers together; null where the site does not carry the item',
  })
  onOrder: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description:
      'What the site still has to issue on requested stock transfers it supplies; null where the site does not carry the item',
  })
  committed: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description:
      'Where the stock lands once everything on order arrives and what is committed has left; null where the site does not carry the item',
  })
  withOrders: DisplayUomQuantityResponseDto | null;

  @ApiProperty({
    type: DisplayUomQuantityResponseDto,
    nullable: true,
    description: 'How much more reaches the maximum from where the stock lands, never below 0; null without one',
  })
  upToMax: DisplayUomQuantityResponseDto | null;
}
