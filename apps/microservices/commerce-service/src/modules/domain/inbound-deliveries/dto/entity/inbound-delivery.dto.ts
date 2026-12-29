import type { ImportConsignmentStatus, InboundDeliverySource, InboundDeliveryStatus, PurchaseRef } from '@/db/schema';
import type { InboundDeliveryRow } from '../../repositories/inbound-deliveries.repository';

export class InboundDeliveryDto {
  id: string;
  deliveryNumber: string;
  legalEntityId: string;
  siteId: string;
  supplierId: string;
  supplierName: string;
  purchases: PurchaseRef[];
  status: InboundDeliveryStatus;
  source: InboundDeliverySource;
  expectedDeliveryDate: string;
  carrier: string | null;
  trackingNumber: string | null;
  supplierDeliveryNoteNumber: string | null;
  supplierDeliveryNoteDate: string | null;
  notes: string | null;
  lineCount: number;
  poNumbers: string[];
  goodsReceiptCount: number;
  draftGoodsReceiptId: string | null;
  isEditable: boolean;
  canCancel: boolean;
  canDelete: boolean;
  canReceive: boolean;
  importConsignmentId: string | null;
  importConsignmentNumber: string | null;
  importConsignmentStatus: ImportConsignmentStatus | null;
  createdAt: string;
  updatedAt: string;

  static from(row: InboundDeliveryRow): InboundDeliveryDto {
    const dto = new InboundDeliveryDto();
    dto.id = row.id;
    dto.deliveryNumber = row.deliveryNumber;
    dto.legalEntityId = row.legalEntityId;
    dto.siteId = row.siteId;
    dto.supplierId = row.supplierId;
    dto.supplierName = row.supplierName ?? '';
    dto.purchases = row.purchases;
    dto.status = row.status;
    dto.source = row.source;
    dto.expectedDeliveryDate = row.expectedDeliveryDate;
    dto.carrier = row.carrier;
    dto.trackingNumber = row.trackingNumber;
    dto.supplierDeliveryNoteNumber = row.supplierDeliveryNoteNumber;
    dto.supplierDeliveryNoteDate = row.supplierDeliveryNoteDate;
    dto.notes = row.notes;
    dto.lineCount = row.lineCount;
    dto.poNumbers = row.poNumbers;
    dto.goodsReceiptCount = row.goodsReceiptCount;
    dto.draftGoodsReceiptId = row.draftGoodsReceiptId;
    dto.isEditable = row.isEditable;
    dto.canCancel = row.canCancel;
    dto.canDelete = row.canDelete;
    dto.canReceive = row.canReceive;
    dto.importConsignmentId = row.importConsignmentId;
    dto.importConsignmentNumber = row.importConsignmentNumber;
    dto.importConsignmentStatus = row.importConsignmentStatus;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
