import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import { ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { PurchaseRef } from '@/schemas/purchases';
import { purchasePath } from '@/utils/featurePaths';

// "Part of PUR-…" chips linking a document to the purchases it belongs to; nothing for a manual document
export const PartOfPurchaseChips = ({ purchases }: { purchases: PurchaseRef[] }) => {
  const featurePaths = useFeaturePaths();
  return purchases.map((purchase) => {
    const path = purchasePath(featurePaths, purchase);
    const label = (
      <>
        <ShoppingCart className="size-3" />
        {`Part of ${purchase.purchaseNumber}`}
      </>
    );
    return path ? (
      <Badge key={purchase.id} variant="outline" asChild>
        <Link to={path}>{label}</Link>
      </Badge>
    ) : (
      <Badge key={purchase.id} variant="outline">
        {label}
      </Badge>
    );
  });
};
