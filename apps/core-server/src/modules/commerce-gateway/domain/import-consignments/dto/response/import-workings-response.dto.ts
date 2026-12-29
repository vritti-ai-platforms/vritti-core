import { type ImportChargeKind, ImportChargeKindValues } from '@commerce/import-rules/import-rule-values';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class ImportWorkedLineResponseDto {
  @ApiProperty()
  lineId: string;

  @ApiProperty()
  inventoryItemName: string;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  goodsValue: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Freight customs counts', nullable: true })
  freight: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Insurance customs counts', nullable: true })
  insurance: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  customsValue: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Charges that do not come back', nullable: true })
  duty: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  recoverableTax: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: "Its share of the consignment's costs", nullable: true })
  costs: CurrencyAmountDto | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What the stock received took of duty and costs' })
  landed: CurrencyAmountDto;
}

export class ImportWorkedChargeResponseDto {
  @ApiProperty()
  code: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: Object.values(ImportChargeKindValues) })
  kind: ImportChargeKind;

  @ApiProperty()
  isRecoverable: boolean;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  amount: CurrencyAmountDto | null;
}

export class ImportIssueResponseDto {
  @ApiPropertyOptional({ type: String, nullable: true })
  lineId: string | null;

  @ApiProperty()
  message: string;
}

export class ImportWorkingsResponseDto {
  @ApiProperty({ description: 'Whether customs assessed it, instead of being worked out from the import rules' })
  isAssessed: boolean;

  @ApiProperty({ description: 'The day whose tariffs and rates apply' })
  onDate: string;

  @ApiProperty()
  currencyCode: string;

  @ApiProperty()
  rates: Record<string, { fromUnits: number; toUnits: number }>;

  @ApiProperty({ type: [String], description: 'Currencies a rate is still missing from' })
  missingRates: string[];

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  customsValue: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  duty: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  recoverableTax: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  costs: CurrencyAmountDto | null;

  @ApiProperty({ type: CurrencyAmountDto })
  landed: CurrencyAmountDto;

  @ApiProperty({ type: [ImportWorkedChargeResponseDto] })
  charges: ImportWorkedChargeResponseDto[];

  @ApiProperty({ type: [ImportWorkedLineResponseDto] })
  lines: ImportWorkedLineResponseDto[];

  @ApiProperty({ type: [ImportIssueResponseDto], description: 'What keeps it from being known' })
  issues: ImportIssueResponseDto[];
}
