import type { LegalEntityLegalNameRow } from '../../repositories/parties.repository';

export class LegalEntityLegalNameDto {
  legalEntityId: string;
  legalName: string | null;

  // Maps a legal entity's party to its legal name
  static from(row: LegalEntityLegalNameRow): LegalEntityLegalNameDto {
    const dto = new LegalEntityLegalNameDto();
    dto.legalEntityId = row.legalEntityId;
    dto.legalName = row.legalName;
    return dto;
  }
}
