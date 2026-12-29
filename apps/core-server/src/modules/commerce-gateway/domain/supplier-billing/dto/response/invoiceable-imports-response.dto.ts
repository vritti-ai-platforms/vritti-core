import {
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
} from '@commerce/supplier-delivery-costs/delivery-cost-values';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class InvoiceableImportCostResponseDto {
  @ApiProperty({ description: 'ID of the cost; an IMPORT_COST line names it' })
  importConsignmentCostId: string;

  @ApiProperty()
  consignmentId: string;

  @ApiProperty({ example: 'IMP-202612-0001' })
  consignmentNumber: string;

  @ApiProperty({ enum: Object.values(DeliveryCostCategoryValues) })
  category: DeliveryCostCategory;

  @ApiPropertyOptional({ nullable: true })
  description: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What was agreed, in the currency it was agreed in' })
  amount: CurrencyAmountDto;
}

export class ReimbursableDutyResponseDto {
  @ApiProperty({ description: 'ID of the declaration; a DUTY_REIMBURSEMENT line names it' })
  customsDeclarationId: string;

  @ApiProperty()
  declarationNumber: string;

  @ApiProperty()
  consignmentId: string;

  @ApiProperty({ example: 'IMP-202612-0001' })
  consignmentNumber: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What customs charged' })
  assessedAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What no live invoice asks back yet' })
  openAmount: CurrencyAmountDto;
}

export class InvoiceableImportsResponseDto {
  @ApiProperty({ type: [InvoiceableImportCostResponseDto] })
  costs: InvoiceableImportCostResponseDto[];

  @ApiProperty({ type: [ReimbursableDutyResponseDto] })
  duties: ReimbursableDutyResponseDto[];
}
