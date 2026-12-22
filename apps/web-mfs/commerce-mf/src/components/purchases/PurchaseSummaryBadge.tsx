import { Badge } from '@vritti/quantum-ui/Badge';
import { type PurchaseTableRow, purchaseSummaryConfig } from '@/schemas/purchases';

interface PurchaseSummaryBadgeProps {
  purchase: Pick<PurchaseTableRow, 'summary'>;
}

// Where an open purchase stands: its approval step until it is approved, then how far its items have got as a whole
export const PurchaseSummaryBadge = ({ purchase }: PurchaseSummaryBadgeProps) => {
  if (!purchase.summary) return null;
  const { label, variant } = purchaseSummaryConfig[purchase.summary];
  return <Badge variant={variant}>{label}</Badge>;
};
