import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  PRICE_CALCULATIONS,
  PRICE_ELEMENT_KINDS,
  PRICE_ELEMENT_SOURCES,
  PRICE_SCALE_BASES,
  PRICE_SCALE_TYPES,
} from '../request/create-price-element.dto';

export class PriceElementResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() code: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: PRICE_ELEMENT_KINDS }) kind: (typeof PRICE_ELEMENT_KINDS)[number];
  @ApiProperty({ enum: PRICE_ELEMENT_SOURCES }) source: (typeof PRICE_ELEMENT_SOURCES)[number];
  @ApiProperty({ enum: PRICE_CALCULATIONS }) calculation: (typeof PRICE_CALCULATIONS)[number];
  @ApiProperty({ enum: PRICE_SCALE_BASES }) scaleBasis: (typeof PRICE_SCALE_BASES)[number];
  @ApiPropertyOptional({ nullable: true, enum: PRICE_SCALE_TYPES })
  scaleType: (typeof PRICE_SCALE_TYPES)[number] | null;
  @ApiPropertyOptional({ nullable: true }) priceSearchSequenceId: string | null;
  @ApiPropertyOptional({ nullable: true }) priceSearchSequenceName: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ description: 'Pricing scheme steps that use this element' }) schemeCount: number;
  @ApiProperty({ description: 'False while a pricing scheme uses it' }) canDelete: boolean;
  @ApiProperty() createdAt: string;
  @ApiProperty() updatedAt: string;
}
