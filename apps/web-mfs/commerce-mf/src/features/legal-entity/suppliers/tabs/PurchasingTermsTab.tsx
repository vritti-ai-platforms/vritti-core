import { Empty } from '@vritti/quantum-ui/Empty';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Building2 } from 'lucide-react';
import type React from 'react';
import { purchasingTermsOf } from '@/components/suppliers/purchasingTerms';
import { SupplierTermsOverview } from '@/components/suppliers/SupplierTermsOverview';
import { useSupplierPurchasingOrgTerms } from '@/hooks/legal-entity/suppliers';

interface PurchasingTermsTabProps {
  supplierId: string;
}

// The supplier's buying terms in each purchasing organization serving the legal entity, read-only: each purchasing
// organization keeps its own
export const PurchasingTermsTab: React.FC<PurchasingTermsTabProps> = ({ supplierId }) => {
  const { data, isLoading } = useSupplierPurchasingOrgTerms(supplierId);

  if (isLoading || !data) return <Skeleton className="h-64 w-full" />;
  if (data.length === 0) {
    return (
      <Empty
        icon={<Building2 />}
        title="Not extended to a purchasing organization"
        description="No purchasing organization serving this legal entity buys from the supplier yet."
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {data.map((terms) => (
        <div key={terms.id} className="flex flex-col gap-3">
          <Typography variant="subtitle1">{terms.purchasingOrganizationName}</Typography>
          <SupplierTermsOverview
            currencyCode={terms.currencyCode}
            currencyCodes={terms.currencyCodes}
            paymentTermName={terms.paymentTermName}
            purchaseType={terms.purchaseType}
            purchasing={purchasingTermsOf(terms)}
            orderContact={terms.orderContactName}
            orderEmail={terms.orderEmail}
            orderPhone={terms.orderPhone}
          />
        </div>
      ))}
    </div>
  );
};
