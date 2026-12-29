import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { type BilledCostCategory, type CostDistributionMethod, convertMinorAt, type ExchangeRatio } from '@/db/schema';
import type { ImportConsignmentCostRow } from '../../repositories/import-consignment-costs.repository';

export class ImportConsignmentCostDto {
  id: string;
  category: BilledCostCategory;
  payeeSupplierId: string;
  payeeSupplierName: string;
  description: string | null;
  amount: CurrencyAmountDto;
  exchangeRate: ExchangeRatio;
  distribution: CostDistributionMethod;
  inCustomsValue: boolean;
  // The amount agreed, what a posted invoice charged for it and what stock took of it, in the consignment's currency
  value: CurrencyAmountDto;
  invoicedValue: CurrencyAmountDto | null;
  landedValue: CurrencyAmountDto;
  invoice: { id: string; documentNumber: string; status: string } | null;

  static from(row: ImportConsignmentCostRow, currencyCode: string): ImportConsignmentCostDto {
    const dto = new ImportConsignmentCostDto();
    dto.id = row.id;
    dto.category = row.category;
    dto.payeeSupplierId = row.payeeSupplierId;
    dto.payeeSupplierName = row.payeeSupplierName;
    dto.description = row.description;
    dto.amount = CurrencyAmountDto.from(row.amount, row.currencyCode);
    dto.exchangeRate = row.exchangeRate;
    dto.distribution = row.distribution;
    dto.inCustomsValue = row.inCustomsValue;
    dto.value = CurrencyAmountDto.from(
      convertMinorAt(row.amount, row.currencyCode, currencyCode, row.exchangeRate),
      currencyCode,
    );
    dto.invoicedValue = row.invoicedValue === null ? null : CurrencyAmountDto.from(row.invoicedValue, currencyCode);
    dto.landedValue = CurrencyAmountDto.from(BigInt(row.landedValue), currencyCode);
    dto.invoice = row.invoice;
    return dto;
  }
}
