import { useFormatters } from '@vritti/quantum-ui/hooks';
import type { PurchaseSupplierSummary } from '@/schemas/purchases';
import { PurchaseCoverage } from '../../PurchaseCoverage';
import { coveragePercent } from '../../purchaseState';

interface SupplierProgressBarsProps {
  supplier: Pick<
    PurchaseSupplierSummary,
    'allocatedPrimaryQty' | 'orderedPrimaryQty' | 'receivedPrimaryQty' | 'invoicedPrimaryQty'
  >;
}

// How much of what a supplier was allocated is ordered, received and invoiced, in the items' primary units
export const SupplierProgressBars = ({ supplier }: SupplierProgressBarsProps) => {
  const fmt = useFormatters();
  const allocated = fmt.number(supplier.allocatedPrimaryQty).primary;
  const stages = [
    { key: 'ordered', label: 'ordered', qty: supplier.orderedPrimaryQty },
    { key: 'received', label: 'received', qty: supplier.receivedPrimaryQty },
    { key: 'invoiced', label: 'invoiced', qty: supplier.invoicedPrimaryQty },
  ];
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {stages.map((stage) => (
        <PurchaseCoverage
          key={stage.key}
          percent={coveragePercent(stage.qty, supplier.allocatedPrimaryQty)}
          caption={`${fmt.number(stage.qty).primary} of ${allocated} ${stage.label}`}
        />
      ))}
    </div>
  );
};
