import { Tooltip } from '@vritti/quantum-ui/Tooltip';
import type React from 'react';
import { PurchaseApprovalStatusValues, type PurchaseData } from '@/schemas/purchases';
import type { PurchasesBinding } from './bindings';
import { PurchaseSummaryBadge } from './PurchaseSummaryBadge';

interface PurchaseProgressBadgeProps {
  binding: PurchasesBinding;
  purchase: Pick<PurchaseData, 'id' | 'approvalStatus' | 'rejectionReason'>;
}

// Where an open purchase stands, read from its progress, with why it was rejected on hover; nothing until it loads
export const PurchaseProgressBadge: React.FC<PurchaseProgressBadgeProps> = ({ binding, purchase }) => {
  const { data: progress } = binding.usePurchaseProgress(purchase.id);
  if (!progress) return null;
  const badge = <PurchaseSummaryBadge purchase={progress} />;
  if (purchase.approvalStatus === PurchaseApprovalStatusValues.REJECTED && purchase.rejectionReason) {
    return <Tooltip content={`Rejected: “${purchase.rejectionReason}”`}>{badge}</Tooltip>;
  }
  return badge;
};
