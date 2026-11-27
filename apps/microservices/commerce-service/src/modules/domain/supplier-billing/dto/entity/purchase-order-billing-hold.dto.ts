import type { SupplierBillingHoldCode, SupplierBillingStatus } from '@/db/schema';
import type { PurchaseOrderBillingHoldRow } from '../../repositories/supplier-billing-holds.repository';

export class PurchaseOrderBillingHoldDto {
  id: string;
  code: SupplierBillingHoldCode;
  detail: string;
  blocksPayment: boolean;
  supplierBillingId: string;
  supplierBillingLineId: string | null;
  documentNumber: string;
  invoiceStatus: SupplierBillingStatus;
  purchaseOrderItemId: string | null;
  lotNumber: string | null;

  static from(row: PurchaseOrderBillingHoldRow): PurchaseOrderBillingHoldDto {
    const dto = new PurchaseOrderBillingHoldDto();
    dto.id = row.id;
    dto.code = row.code;
    dto.detail = row.detail;
    dto.blocksPayment = row.blocksPayment;
    dto.supplierBillingId = row.supplierBillingId;
    dto.supplierBillingLineId = row.supplierBillingLineId;
    dto.documentNumber = row.documentNumber;
    dto.invoiceStatus = row.invoiceStatus;
    dto.purchaseOrderItemId = row.purchaseOrderItemId;
    dto.lotNumber = row.lotNumber;
    return dto;
  }
}
