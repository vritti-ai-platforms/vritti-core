import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Pencil, ShoppingCart } from 'lucide-react';
import type React from 'react';
import { usePurchaseTypes } from '@/hooks/organization/purchase-types';
import type { SupplierEnrollmentKey } from '@/schemas/supplier-enrollments';
import type { SupplierEnrollmentPurchasingBinding } from '../../bindings';
import { EditPurchasingDialog } from './EditPurchasingDialog';
import { PurchasingFlow } from './PurchasingFlow';

interface PurchasingTabProps {
  binding: SupplierEnrollmentPurchasingBinding;
  enrollmentKey: SupplierEnrollmentKey;
  editPermission: string;
  supplierName: string;
  siteLabel: string;
}

// How purchasing from the supplier at the site runs, drawn as its purchase type's flow with each setting on the step it
// acts on — copied onto a PO when it is made, so later edits never change a PO in flight
export const PurchasingTab: React.FC<PurchasingTabProps> = ({
  binding,
  enrollmentKey,
  editPermission,
  supplierName,
  siteLabel,
}) => {
  const editDialog = useDialog();
  const { data: purchasing } = binding.usePurchasing(enrollmentKey);
  const { typeOf } = usePurchaseTypes();
  if (!purchasing) return null;
  const type = typeOf(purchasing.purchaseType);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <CardTitle>{`Purchasing at ${siteLabel}`}</CardTitle>
          <CardDescription>
            {`Each new purchase order from ${supplierName} here copies these settings; ones already made keep theirs.`}
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          permission={editPermission}
          startAdornment={<Pencil className="size-4" />}
          onClick={editDialog.open}
        >
          Edit Purchasing
        </Button>
      </CardHeader>
      <CardContent>{type && <PurchasingFlow type={type} purchasing={purchasing} />}</CardContent>
      <Dialog
        handle={editDialog}
        icon={ShoppingCart}
        className="max-w-4xl"
        title="Edit Purchasing"
        description={`Approval, receiving and invoice matching for purchases from ${supplierName} at ${siteLabel}.`}
        content={(close) => (
          <EditPurchasingDialog
            binding={binding}
            enrollmentKey={enrollmentKey}
            purchasing={purchasing}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </Card>
  );
};
