import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { TransportDocumentRuleRow } from '../../repositories/transport-document-rules.repository';

export class TransportDocumentRuleDto {
  id: string;
  countryCode: string;
  // The region of the country it is for; none for the whole country
  jurisdiction: { id: string; name: string } | null;
  documentName: string;
  threshold: CurrencyAmountDto;
  createdAt: Date;
  updatedAt: Date;

  // Shapes one rule with its region's name
  static from(row: TransportDocumentRuleRow): TransportDocumentRuleDto {
    const dto = new TransportDocumentRuleDto();
    dto.id = row.id;
    dto.countryCode = row.countryCode;
    dto.jurisdiction =
      row.jurisdictionId && row.jurisdictionName ? { id: row.jurisdictionId, name: row.jurisdictionName } : null;
    dto.documentName = row.documentName;
    dto.threshold = CurrencyAmountDto.from(row.threshold, row.currencyCode);
    dto.createdAt = row.createdAt;
    dto.updatedAt = row.updatedAt;
    return dto;
  }
}
