import { type ImportChargeKind, ImportChargeKindValues } from '@commerce/import-rules/import-rule-values';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  type CustomsDeclarationStatus,
  CustomsDeclarationStatusValues,
  type CustomsDutyPayer,
  CustomsDutyPayerValues,
} from '../../import-consignment-values';

export class CustomsDeclarationChargeResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  code: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: Object.values(ImportChargeKindValues) })
  kind: ImportChargeKind;

  @ApiProperty()
  isRecoverable: boolean;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'What it is charged on', nullable: true })
  base: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'What the import rules work it out to; empty while not known',
    nullable: true,
  })
  calculatedAmount: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'What customs charged', nullable: true })
  assessedAmount: CurrencyAmountDto | null;

  @ApiProperty({ description: 'Whether it was entered by hand' })
  isAmountChanged: boolean;
}

export class CustomsDeclarationLineResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  consignmentLineId: string;

  @ApiProperty()
  inventoryItemName: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  commodityCode: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  originCountryCode: string | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  calculatedValue: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  customsValue: CurrencyAmountDto | null;

  @ApiProperty({ description: 'Whether it was entered by hand' })
  isValueChanged: boolean;

  @ApiProperty({ type: [CustomsDeclarationChargeResponseDto] })
  charges: CustomsDeclarationChargeResponseDto[];
}

export class CustomsDeclarationResponseDto {
  @ApiProperty()
  id: string;

  @ApiPropertyOptional({ type: String, description: 'The declaration it amends', nullable: true })
  amendsId: string | null;

  @ApiProperty({ enum: Object.values(CustomsDeclarationStatusValues) })
  status: CustomsDeclarationStatus;

  @ApiProperty()
  declarationNumber: string;

  @ApiProperty()
  declarationDate: string;

  @ApiProperty({ description: "What each currency was taken to be worth in the consignment's" })
  rates: Record<string, { fromUnits: number; toUnits: number }>;

  @ApiProperty({ enum: Object.values(CustomsDutyPayerValues) })
  paidBy: CustomsDutyPayer;

  @ApiPropertyOptional({ type: String, nullable: true })
  agentSupplierId: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  agentSupplierName: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  paidOn: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  paymentReference: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  notes: string | null;

  @ApiPropertyOptional({ type: String, nullable: true })
  postedAt: string | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true })
  customsValue: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'Everything customs charges', nullable: true })
  totalAmount: CurrencyAmountDto | null;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'The part of it that comes back', nullable: true })
  recoverableAmount: CurrencyAmountDto | null;

  @ApiProperty({ type: [CustomsDeclarationLineResponseDto] })
  lines: CustomsDeclarationLineResponseDto[];
}
