import type { PurchaseApprovalStatus, PurchaseStatus } from '@/db/schema';
import type { PurchaseRow } from '../../repositories/purchases.repository';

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
  SUBMIT: 'SUBMIT',
  WITHDRAW: 'WITHDRAW',
  APPROVE: 'APPROVE',
  REJECT: 'REJECT',
} as const;

export type PurchaseAction = (typeof PurchaseActionValues)[keyof typeof PurchaseActionValues];

export const PurchaseOwnershipValues = {
  SITE: 'SITE',
  CENTRAL: 'CENTRAL',
} as const;

export type PurchaseOwnership = (typeof PurchaseOwnershipValues)[keyof typeof PurchaseOwnershipValues];

export const PurchaseStatusLabels: Record<PurchaseStatus, string> = {
  OPEN: 'Open',
  CLOSED: 'Closed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const PurchaseApprovalStatusLabels: Record<PurchaseApprovalStatus, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  REJECTED: 'Rejected',
  APPROVED: 'Approved',
};

export class PurchaseDto {
  id: string;
  purchaseNumber: string;
  status: PurchaseStatus;
  approvalStatus: PurchaseApprovalStatus;
  rejectionReason: string | null;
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

  static from(row: PurchaseRow): PurchaseDto {
    const dto = new PurchaseDto();
    dto.id = row.id;
    dto.purchaseNumber = row.purchaseNumber;
    dto.status = row.status;
    dto.approvalStatus = row.approvalStatus;
    dto.rejectionReason = row.rejectionReason;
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
