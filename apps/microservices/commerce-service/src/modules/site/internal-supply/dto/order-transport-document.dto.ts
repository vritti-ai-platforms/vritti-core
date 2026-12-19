import type { TransportDocumentRequirement } from '@domain/transport-document-rules/services/transport-document-rules.service';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { Order } from '@/db/schema';

export class OrderTransportDocumentDto {
  // The document the rule names, e.g. an e-way bill
  documentName: string;
  // The value from which the document is needed
  threshold: CurrencyAmountDto;
  // What the order's next delivery carries, at the price it is transferred at
  value: CurrencyAmountDto;
  required: boolean;
  // The document recorded for the next delivery; null until one is
  number: string | null;
  date: string | null;

  static from(
    order: Pick<Order, 'currencyCode' | 'transportDocumentNumber' | 'transportDocumentDate'>,
    rule: TransportDocumentRequirement,
    value: bigint,
    required: boolean,
  ): OrderTransportDocumentDto {
    const dto = new OrderTransportDocumentDto();
    dto.documentName = rule.documentName;
    dto.threshold = CurrencyAmountDto.from(rule.threshold, rule.currencyCode);
    dto.value = CurrencyAmountDto.from(value, order.currencyCode);
    dto.required = required;
    dto.number = order.transportDocumentNumber;
    dto.date = order.transportDocumentDate;
    return dto;
  }
}
