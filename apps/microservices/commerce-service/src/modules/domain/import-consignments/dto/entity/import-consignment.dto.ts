import type { ImportConsignmentStatus, ImportDeliveryTerms } from '@/db/schema';
import type { ImportConsignmentCounts, ImportConsignmentRow } from '../../repositories/import-consignments.repository';

export class ImportConsignmentDto {
  id: string;
  consignmentNumber: string;
  legalEntityId: string;
  siteId: string;
  status: ImportConsignmentStatus;
  countryCode: string;
  currencyCode: string;
  deliveryTerms: ImportDeliveryTerms;
  deliveryTermsPlace: string | null;
  transportDocumentNumber: string | null;
  expectedArrivalDate: string;
  notes: string | null;
  supplierNames: string[];
  deliveryNumbers: string[];
  declarationNumber: string | null;
  hasReceivedGoods: boolean;
  canDelete: boolean;
  createdAt: string;

  static from(row: ImportConsignmentRow): ImportConsignmentDto {
    const dto = new ImportConsignmentDto();
    dto.id = row.id;
    dto.consignmentNumber = row.consignmentNumber;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.status = row.status;
    dto.countryCode = row.countryCode;
    dto.currencyCode = row.currencyCode;
    dto.deliveryTerms = row.deliveryTerms;
    dto.deliveryTermsPlace = row.deliveryTermsPlace;
    dto.transportDocumentNumber = row.transportDocumentNumber;
    dto.expectedArrivalDate = row.expectedArrivalDate;
    dto.notes = row.notes;
    dto.supplierNames = row.supplierNames;
    dto.deliveryNumbers = row.deliveryNumbers;
    dto.declarationNumber = row.declarationNumber;
    dto.hasReceivedGoods = row.hasReceivedGoods;
    dto.canDelete = row.canDelete;
    dto.createdAt = row.createdAt.toISOString();
    return dto;
  }
}

export class ImportConsignmentCountsDto {
  lineCount: number;
  costCount: number;
  declarationCount: number;

  static from(counts: ImportConsignmentCounts): ImportConsignmentCountsDto {
    const dto = new ImportConsignmentCountsDto();
    dto.lineCount = counts.lineCount;
    dto.costCount = counts.costCount;
    dto.declarationCount = counts.declarationCount;
    return dto;
  }
}
