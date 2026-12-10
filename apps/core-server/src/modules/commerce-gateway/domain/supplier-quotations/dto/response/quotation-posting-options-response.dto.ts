import { ApiProperty } from '@nestjs/swagger';

export const QuotationLineProblemCodeValues = {
  UNIT_NOT_USABLE: 'UNIT_NOT_USABLE',
  SUPPLIER_ITEM_NOT_ALLOWED: 'SUPPLIER_ITEM_NOT_ALLOWED',
  MRP_NOT_RECORDED: 'MRP_NOT_RECORDED',
  PRICE_STARTS_SAME_DAY_EVERY_SITE: 'PRICE_STARTS_SAME_DAY_EVERY_SITE',
  PRICE_STARTS_SAME_DAY_AT_SITES: 'PRICE_STARTS_SAME_DAY_AT_SITES',
} as const;

export type QuotationLineProblemCode =
  (typeof QuotationLineProblemCodeValues)[keyof typeof QuotationLineProblemCodeValues];

export class QuotationPostingProblemResponseDto {
  @ApiProperty({ description: 'Quotation line ID', format: 'uuid' })
  lineId: string;

  @ApiProperty({ description: "The line's item", example: 'Cocoa Powder' })
  inventoryItemName: string;

  @ApiProperty({ description: "The line's unit", example: 'pack' })
  uomSymbol: string;

  @ApiProperty({
    description:
      'What stops the line: its unit, its supplier item or its MRP stop any posting; a price starting the same day stops posting where that price is',
    enum: Object.values(QuotationLineProblemCodeValues),
  })
  code: QuotationLineProblemCode;

  @ApiProperty({ description: 'The problem in a sentence', example: 'A price already starts 10 Dec 2026 at 1 site.' })
  message: string;
}

export class QuotationPostingTargetResponseDto {
  @ApiProperty({ description: 'Whether the quotation can be posted here' })
  canPost: boolean;

  @ApiProperty({
    description: 'What stops it, line by line; empty when it can',
    type: [QuotationPostingProblemResponseDto],
  })
  problems: QuotationPostingProblemResponseDto[];
}

export class QuotationPostingSiteResponseDto extends QuotationPostingTargetResponseDto {
  @ApiProperty({ description: 'Site ID', format: 'uuid' })
  siteId: string;

  @ApiProperty({ description: 'Site name', example: 'Main Warehouse' })
  siteName: string;
}

export class QuotationPostingOptionsResponseDto {
  @ApiProperty({ description: 'Posting the prices for every site', type: QuotationPostingTargetResponseDto })
  everySite: QuotationPostingTargetResponseDto;

  @ApiProperty({
    description: "Posting the prices for each of the purchasing organization's sites, by name",
    type: [QuotationPostingSiteResponseDto],
  })
  sites: QuotationPostingSiteResponseDto[];
}
