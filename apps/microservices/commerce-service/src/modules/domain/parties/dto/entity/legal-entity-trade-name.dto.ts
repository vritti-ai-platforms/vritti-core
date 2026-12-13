import type { LegalEntityTradeNameRow } from '../../repositories/parties.repository';

export class LegalEntityTradeNameDto {
  legalEntityId: string;
  tradeName: string;

  // Maps a legal entity's party to its trade name
  static from(row: LegalEntityTradeNameRow): LegalEntityTradeNameDto {
    const dto = new LegalEntityTradeNameDto();
    dto.legalEntityId = row.legalEntityId;
    dto.tradeName = row.tradeName;
    return dto;
  }
}
