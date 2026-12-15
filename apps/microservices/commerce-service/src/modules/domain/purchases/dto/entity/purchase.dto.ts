import type { Purchase, PurchaseStatus } from '@/db/schema';

export const PurchaseActionValues = {
  CHANGE_NOTES: 'CHANGE_NOTES',
  ENABLE_QUOTATIONS: 'ENABLE_QUOTATIONS',
  DISABLE_QUOTATIONS: 'DISABLE_QUOTATIONS',
  CHANGE_MIN_QUOTATIONS: 'CHANGE_MIN_QUOTATIONS',
  CANCEL: 'CANCEL',
  DELETE: 'DELETE',
  EDIT_ITEMS: 'EDIT_ITEMS',
  REQUEST_QUOTATION: 'REQUEST_QUOTATION',
  EDIT_ALLOCATIONS: 'EDIT_ALLOCATIONS',
  RELEASE_ITEMS: 'RELEASE_ITEMS',
  CLOSE: 'CLOSE',
} as const;

export type PurchaseAction = (typeof PurchaseActionValues)[keyof typeof PurchaseActionValues];

export const SitePurchaseViewValues = {
  RAISED_HERE: 'RAISED_HERE',
  FOR_THIS_SITE: 'FOR_THIS_SITE',
} as const;

export type SitePurchaseView = (typeof SitePurchaseViewValues)[keyof typeof SitePurchaseViewValues];

export const PurchaseStatusLabels: Record<PurchaseStatus, string> = {
  OPEN: 'Open',
  CLOSED: 'Closed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export class PurchaseDto {
  id: string;
  purchaseNumber: string;
  status: PurchaseStatus;
  purchasingOrganizationId: string;
  siteId: string | null;
  quotationsRequired: boolean;
  minQuotations: number;
  notes: string | null;
  receivingClosedAt: string | null;
  closeReason: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;

  static from(row: Purchase): PurchaseDto {
    const dto = new PurchaseDto();
    dto.id = row.id;
    dto.purchaseNumber = row.purchaseNumber;
    dto.status = row.status;
    dto.purchasingOrganizationId = row.purchasingOrganizationId;
    dto.siteId = row.siteId;
    dto.quotationsRequired = row.quotationsRequired;
    dto.minQuotations = row.minQuotations;
    dto.notes = row.notes;
    dto.receivingClosedAt = row.receivingClosedAt?.toISOString() ?? null;
    dto.closeReason = row.closeReason;
    dto.completedAt = row.completedAt?.toISOString() ?? null;
    dto.cancelledAt = row.cancelledAt?.toISOString() ?? null;
    dto.cancelReason = row.cancelReason;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
