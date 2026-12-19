import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { IntercompanyBalanceRow } from '../../repositories/customer-billing.repository';

export class IntercompanyBalanceDto {
  sellerLegalEntityId: string;
  buyerLegalEntityId: string;
  openInvoiceCount: number;
  invoicedAmount: CurrencyAmountDto;
  creditedAmount: CurrencyAmountDto;
  paidAmount: CurrencyAmountDto;
  // What the buyer still owes the seller
  outstandingAmount: CurrencyAmountDto;

  // Shapes what one legal entity's invoices to another come to in one currency
  static from(row: IntercompanyBalanceRow): IntercompanyBalanceDto {
    const dto = new IntercompanyBalanceDto();
    dto.sellerLegalEntityId = row.sellerLegalEntityId;
    dto.buyerLegalEntityId = row.buyerLegalEntityId;
    dto.openInvoiceCount = row.openInvoiceCount;
    dto.invoicedAmount = CurrencyAmountDto.from(row.invoicedAmount, row.currencyCode);
    dto.creditedAmount = CurrencyAmountDto.from(row.creditedAmount, row.currencyCode);
    dto.paidAmount = CurrencyAmountDto.from(row.paidAmount, row.currencyCode);
    dto.outstandingAmount = CurrencyAmountDto.from(
      row.invoicedAmount - row.creditedAmount - row.paidAmount,
      row.currencyCode,
    );
    return dto;
  }
}
