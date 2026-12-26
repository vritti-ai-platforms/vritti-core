import { ApiProperty } from '@nestjs/swagger';
import { PRICE_ELEMENT_KINDS } from '../request/create-price-element.dto';

export class PriceExclusionGroupElementResponseDto {
  @ApiProperty() priceElementId: string;
  @ApiProperty() priceElementName: string;
  @ApiProperty({ enum: PRICE_ELEMENT_KINDS }) priceElementKind: (typeof PRICE_ELEMENT_KINDS)[number];
}

export class PriceExclusionGroupResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: [PriceExclusionGroupElementResponseDto] }) elements: PriceExclusionGroupElementResponseDto[];
  @ApiProperty({ description: 'Exclusion rules of pricing schemes that use this group' }) schemeCount: number;
  @ApiProperty({ description: 'False while a pricing scheme uses it' }) canDelete: boolean;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
