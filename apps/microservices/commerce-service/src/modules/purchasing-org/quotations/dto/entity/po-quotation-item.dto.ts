import { SupplierQuotationItemDto } from '@domain/supplier-quotations/dto/entity/supplier-quotation.dto';
import type { QuotationLineProblem } from './quotation-posting-options.dto';

export class PoQuotationItemDto extends SupplierQuotationItemDto {
  problems: QuotationLineProblem[];

  // Adds what stops the line being posted
  static withProblems(item: SupplierQuotationItemDto, problems: QuotationLineProblem[]): PoQuotationItemDto {
    return Object.assign(new PoQuotationItemDto(), item, { problems });
  }
}
