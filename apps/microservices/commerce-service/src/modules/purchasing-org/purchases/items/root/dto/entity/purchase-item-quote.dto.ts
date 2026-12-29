import Decimal from '@vritti/api-sdk/decimal';
import type {
  PurchaseDetailQuotationDto,
  PurchaseDetailQuotationItemDto,
} from '@/modules/purchasing-org/purchases/quotations/dto/entity/purchase-detail-quotation.dto';

export class PurchaseItemQuoteDto {
  quotationId: string;
  quotationNumber: string;
  supplierId: string;
  supplierName: string;
  isPosted: boolean;
  // Whether the item's site may buy it from the supplier; a quote it may not use is still there to compare
  isAllowed: boolean;
  validFrom: string;
  validTo: string | null;
  line: PurchaseDetailQuotationItemDto;

  // Lists every line of the given quotations that quotes the purchase item, with its quotation, cheapest per primary unit
  // first within each currency
  static forItem(
    quotations: PurchaseDetailQuotationDto[],
    purchaseItemId: string,
    isAllowed: (supplierId: string) => boolean,
  ): PurchaseItemQuoteDto[] {
    return quotations
      .flatMap((quotation) =>
        quotation.items
          .filter((line) => line.purchaseItemId === purchaseItemId)
          .map((line) => {
            const dto = new PurchaseItemQuoteDto();
            dto.quotationId = quotation.id;
            dto.quotationNumber = quotation.quotationNumber;
            dto.supplierId = quotation.supplierId;
            dto.supplierName = quotation.supplierName;
            dto.isPosted = quotation.isPosted;
            dto.isAllowed = isAllowed(quotation.supplierId);
            dto.validFrom = quotation.validFrom;
            dto.validTo = quotation.validTo;
            dto.line = line;
            return dto;
          }),
      )
      .sort(
        (a, b) =>
          a.line.unitPricePerPrimary.currency.localeCompare(b.line.unitPricePerPrimary.currency) ||
          new Decimal(a.line.unitPricePerPrimary.value).comparedTo(b.line.unitPricePerPrimary.value),
      );
  }
}

export class PurchaseItemQuoteRowDto extends PurchaseItemQuoteDto {
  isLowest: boolean;
}
