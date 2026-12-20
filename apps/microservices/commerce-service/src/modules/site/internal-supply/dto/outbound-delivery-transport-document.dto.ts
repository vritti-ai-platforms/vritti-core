import type { TransportDocumentRequirement } from '@domain/transport-document-rules/services/transport-document-rules.service';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { OutboundDelivery } from '@/db/schema';

export class OutboundDeliveryTransportDocumentDto {
  // The document the rule names, e.g. an e-way bill
  documentName: string;
  // The value from which the document is needed
  threshold: CurrencyAmountDto;
  // What the delivery carries, at the price it is transferred at
  value: CurrencyAmountDto;
  required: boolean;
  // The document recorded for the delivery; null until one is
  number: string | null;
  date: string | null;

  static from(
    delivery: Pick<OutboundDelivery, 'transportDocumentNumber' | 'transportDocumentDate'>,
    rule: TransportDocumentRequirement,
    value: CurrencyAmountDto,
    required: boolean,
  ): OutboundDeliveryTransportDocumentDto {
    const dto = new OutboundDeliveryTransportDocumentDto();
    dto.documentName = rule.documentName;
    dto.threshold = CurrencyAmountDto.from(rule.threshold, rule.currencyCode);
    dto.value = value;
    dto.required = required;
    dto.number = delivery.transportDocumentNumber;
    dto.date = delivery.transportDocumentDate;
    return dto;
  }
}
