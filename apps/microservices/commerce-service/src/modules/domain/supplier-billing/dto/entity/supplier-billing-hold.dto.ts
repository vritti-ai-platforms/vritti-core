import type { SupplierBillingHold, SupplierBillingHoldCode, SupplierBillingHoldStatus } from '@/db/schema';

export class SupplierBillingHoldDto {
  id: string;
  supplierBillingId: string;
  supplierBillingLineId: string | null;
  code: SupplierBillingHoldCode;
  detail: string;
  blocksPayment: boolean;
  status: SupplierBillingHoldStatus;
  releasedBy: string | null;
  releasedAt: string | null;
  releaseReason: string | null;
  createdAt: string;
  updatedAt: string;

  static from(row: SupplierBillingHold): SupplierBillingHoldDto {
    const dto = new SupplierBillingHoldDto();
    dto.id = row.id;
    dto.supplierBillingId = row.supplierBillingId;
    dto.supplierBillingLineId = row.supplierBillingLineId;
    dto.code = row.code;
    dto.detail = row.detail;
    dto.blocksPayment = row.blocksPayment;
    dto.status = row.status;
    dto.releasedBy = row.releasedBy;
    dto.releasedAt = row.releasedAt?.toISOString() ?? null;
    dto.releaseReason = row.releaseReason;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
