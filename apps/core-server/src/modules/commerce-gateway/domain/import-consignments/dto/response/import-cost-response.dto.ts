import {
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
  type DeliveryCostDistribution,
  DeliveryCostDistributionValues,
} from '@commerce/supplier-delivery-costs/delivery-cost-values';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class ImportCostInvoiceResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  documentNumber: string;

  @ApiProperty()
  status: string;
}

export class ImportCostResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: Object.values(DeliveryCostCategoryValues), description: 'CUSTOMS is the customs clearance fee' })
  category: DeliveryCostCategory;

  @ApiProperty()
  payeeSupplierId: string;

  @ApiProperty()
  payeeSupplierName: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What was agreed' })
  amount: CurrencyAmountDto;

  @ApiProperty({ description: "What the amount's currency is worth in the consignment's" })
  exchangeRate: { fromUnits: number; toUnits: number };

  @ApiProperty({ enum: Object.values(DeliveryCostDistributionValues) })
  distribution: DeliveryCostDistribution;

  @ApiProperty()
  inCustomsValue: boolean;

  @ApiProperty({ type: CurrencyAmountDto, description: "What was agreed, in the consignment's currency" })
  value: CurrencyAmountDto;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'What a posted invoice charged for it', nullable: true })
  invoicedValue: CurrencyAmountDto | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'What the stock received took of it' })
  landedValue: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: ImportCostInvoiceResponseDto,
    description: 'The live invoice settling it',
    nullable: true,
  })
  invoice: ImportCostInvoiceResponseDto | null;
}
