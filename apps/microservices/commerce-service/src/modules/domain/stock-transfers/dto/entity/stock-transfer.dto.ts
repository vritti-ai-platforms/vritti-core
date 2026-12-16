import type { StockTransferStatus } from '@/db/schema';
import type { StockTransferRow } from '../../repositories/stock-transfers.repository';
import { StockTransferProgressDto } from './stock-transfer-progress.dto';

export const StockTransferStatusLabels: Record<StockTransferStatus, string> = {
  DRAFT: 'Draft',
  REQUESTED: 'Requested',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export type StockTransferRegistrationDto = { id: string; registrationNumber: string };

export type StockTransferIntercompanyDto = { markupPercent: number; paymentTerm: { id: string; name: string } };

export class StockTransferDto {
  id: string;
  transferNumber: string;
  status: StockTransferStatus;
  siteId: string;
  legalEntityId: string;
  supplyingSiteId: string;
  supplyingLegalEntityId: string;
  supplier: { id: string; name: string; code: string };
  purchasingOrganizationId: string;
  purchasingGroupId: string | null;
  notes: string | null;
  supplyingRegistration: StockTransferRegistrationDto | null;
  receivingRegistration: StockTransferRegistrationDto | null;
  intercompany: StockTransferIntercompanyDto | null;
  itemCount: number;
  progress: StockTransferProgressDto;
  requestedAt: Date | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  createdAt: Date;
  updatedAt: Date;

  // Shapes a transfer with both sites, its supplier, registrations, terms between legal entities and progress
  static from(row: StockTransferRow): StockTransferDto {
    const dto = new StockTransferDto();
    dto.id = row.id;
    dto.transferNumber = row.transferNumber;
    dto.status = row.status;
    dto.siteId = row.siteId;
    dto.legalEntityId = row.legalEntityId;
    dto.supplyingSiteId = row.supplyingSiteId;
    dto.supplyingLegalEntityId = row.supplyingLegalEntityId;
    dto.supplier = { id: row.supplierId, name: row.supplierName, code: row.supplierCode };
    dto.purchasingOrganizationId = row.purchasingOrganizationId;
    dto.purchasingGroupId = row.purchasingGroupId;
    dto.notes = row.notes;
    dto.supplyingRegistration = registrationOf(row.supplyingRegistrationId, row.supplyingRegistrationNumber);
    dto.receivingRegistration = registrationOf(row.receivingRegistrationId, row.receivingRegistrationNumber);
    dto.intercompany = intercompanyOf(row);
    dto.itemCount = row.itemCount;
    dto.progress = StockTransferProgressDto.from(row.progress);
    dto.requestedAt = row.requestedAt;
    dto.completedAt = row.completedAt;
    dto.cancelledAt = row.cancelledAt;
    dto.cancelReason = row.cancelReason;
    dto.createdAt = row.createdAt;
    dto.updatedAt = row.updatedAt;
    return dto;
  }
}

// A snapshotted registration with its number, or none when the site had none
function registrationOf(id: string | null, registrationNumber: string | null): StockTransferRegistrationDto | null {
  return id && registrationNumber ? { id, registrationNumber } : null;
}

// The markup and payment term snapshotted when a transfer from another legal entity was requested, or none
function intercompanyOf(row: StockTransferRow): StockTransferIntercompanyDto | null {
  if (row.transferMarkupPercent === null || row.paymentTermId === null || row.paymentTermName === null) return null;
  return {
    markupPercent: Number(row.transferMarkupPercent),
    paymentTerm: { id: row.paymentTermId, name: row.paymentTermName },
  };
}
