import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import type React from 'react';
import { usePurchaseTypes } from '@/hooks/organization/purchase-types';
import type { PurchaseType } from '@/schemas/purchases';
import type { SupplierPurchasingTerms } from '@/schemas/supplier-terms';
import { PurchasingFlow } from './PurchasingFlow';

interface SupplierTermsOverviewProps {
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
  paymentTermName: string;
  purchaseType: PurchaseType;
  purchasing: SupplierPurchasingTerms;
  orderContact: string | null;
  orderEmail: string | null;
  orderPhone: string | null;
  // Facts only one workspace shows (the site's tax registration and pay-to account)
  children?: React.ReactNode;
}

// A supplier's buying terms as they apply, and the documents its purchase type runs through with the settings on each
export const SupplierTermsOverview: React.FC<SupplierTermsOverviewProps> = ({
  currencyCode,
  currencyCodes,
  paymentTermName,
  purchaseType,
  purchasing,
  orderContact,
  orderEmail,
  orderPhone,
  children,
}) => {
  const { data: types } = usePurchaseTypes();
  const type = types?.find((option) => option.value === purchaseType);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Terms</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-6">
            <DetailField label="Default Currency" type="string" mono value={currencyCode} />
            <DetailField label="Order Currencies" type="string" mono value={currencyCodes.join(', ')} />
            <DetailField label="Payment Term" type="string" value={paymentTermName} />
            <DetailField label="Purchase Type" type="string" value={type?.label} />
            <DetailField label="Order Contact" type="string" value={orderContact} />
            <DetailField label="Order Email" type="string" value={orderEmail} />
            <DetailField label="Order Phone" type="string" value={orderPhone} />
            {children}
          </div>
        </CardContent>
      </Card>
      {type && (
        <Card>
          <CardHeader>
            <CardTitle>How Purchases Run</CardTitle>
          </CardHeader>
          <CardContent>
            <PurchasingFlow type={type} purchasing={purchasing} />
          </CardContent>
        </Card>
      )}
    </div>
  );
};
