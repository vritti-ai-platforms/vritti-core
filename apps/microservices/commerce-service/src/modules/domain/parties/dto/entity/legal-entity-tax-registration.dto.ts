import type { LegalEntityTaxRegistrationRow } from '../../repositories/party-tax-registrations.repository';

export class LegalEntityTaxRegistrationDto {
  id: string;
  legalEntityId: string;
  countryCode: string;
  jurisdictionId: string | null;
  jurisdictionName: string | null;
  jurisdictionCode: string | null;
  registrationNumber: string;
  // A tax registration format code of the country (GSTIN, VAT, ABN, …) or OTHER
  registrationType: string;
  isPrimary: boolean;
  isActive: boolean;
  eInvoicingRequired: boolean;
  createdAt: string;
  updatedAt: string;

  // Maps a legal entity party's registration, with its legal entity and jurisdiction, to the structure's shape
  static from(row: LegalEntityTaxRegistrationRow): LegalEntityTaxRegistrationDto {
    const dto = new LegalEntityTaxRegistrationDto();
    dto.id = row.id;
    dto.legalEntityId = row.legalEntityId;
    dto.countryCode = row.countryCode;
    dto.jurisdictionId = row.jurisdictionId;
    dto.jurisdictionName = row.jurisdictionName;
    dto.jurisdictionCode = row.jurisdictionCode;
    dto.registrationNumber = row.registrationNumber;
    dto.registrationType = row.registrationType;
    dto.isPrimary = row.isPrimary;
    dto.isActive = row.isActive;
    dto.eInvoicingRequired = row.eInvoicingRequired;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
