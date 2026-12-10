import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class PriceWindowResponseDto {
  @ApiProperty({ description: 'Price row ID' })
  id: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Unit price in major units' })
  unitPrice: CurrencyAmountDto;

  @ApiProperty({ description: 'First day the price applies (YYYY-MM-DD)' })
  validFrom: string;

  @ApiPropertyOptional({ description: 'Last day the price applies; null while open-ended', nullable: true })
  validTo: string | null;
}

export class PriceTimelineResponseDto {
  @ApiPropertyOptional({ type: PriceWindowResponseDto, description: 'Price in force today', nullable: true })
  current: PriceWindowResponseDto | null;

  @ApiPropertyOptional({
    type: PriceWindowResponseDto,
    description: 'The window the current one replaced',
    nullable: true,
  })
  previous: PriceWindowResponseDto | null;

  @ApiPropertyOptional({ type: PriceWindowResponseDto, description: 'The next scheduled window', nullable: true })
  next: PriceWindowResponseDto | null;

  @ApiProperty({ type: [PriceWindowResponseDto], description: 'Every window, oldest first' })
  windows: PriceWindowResponseDto[];
}

export class SitePriceLineResponseDto extends PriceTimelineResponseDto {
  @ApiProperty({ description: 'Site ID', format: 'uuid' })
  siteId: string;

  @ApiProperty({ description: 'Site name', example: 'Hyderabad Store' })
  siteName: string;
}

// Each window carries its own currency; a supplier can requote an item in another of its currencies
export class SupplierItemPriceHistoryResponseDto {
  @ApiPropertyOptional({
    description: "Currency every window is in — the context's; null when none is chosen",
    nullable: true,
  })
  currency: string | null;

  @ApiProperty({
    type: [SitePriceLineResponseDto],
    description:
      "A line per charted site, by name, with what it pays: its own prices and the purchasing organization's for every site on the days its own leave uncovered; the context's sites (at most 8), else every site of the purchasing organization. A site without a price in the period has no line.",
  })
  lines: SitePriceLineResponseDto[];
}
