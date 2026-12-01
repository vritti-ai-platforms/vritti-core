import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { Pencil, Timer } from 'lucide-react';
import type React from 'react';
import { useSupplierItemPurchasingData } from '@/hooks/purchasing-org/suppliers';
import { EditPurchasingDataForm } from './EditPurchasingDataForm';

interface PurchasingDataTabProps {
  supplierId: string;
  itemId: string;
  uomSymbol: string;
}

// The lead time and minimum order the purchasing organization buys a supplier item on: its own where set, else the
// organization's default
export const PurchasingDataTab: React.FC<PurchasingDataTabProps> = ({ supplierId, itemId, uomSymbol }) => {
  const { data, isLoading } = useSupplierItemPurchasingData(supplierId, itemId);
  const editDialog = useDialog();

  if (isLoading || !data) return <Skeleton className="h-32 w-full" />;
  const leadTime = data.leadTimeDays ?? data.defaultLeadTimeDays;
  const minOrder = data.minOrderQuantity ?? data.defaultMinOrderQuantity;

  return (
    <Card>
      <CardContent className="flex items-start justify-between gap-6">
        <div className="grid grid-cols-2 gap-6">
          <DetailField
            label="Lead Time (days)"
            type="string"
            value={data.leadTimeDays === null ? `${leadTime} (organization default)` : String(leadTime)}
          />
          <DetailField
            label={`Minimum Order (${uomSymbol})`}
            type="string"
            value={
              minOrder === null
                ? 'None'
                : data.minOrderQuantity === null
                  ? `${minOrder} (organization default)`
                  : String(minOrder)
            }
          />
        </div>
        <Button
          size="sm"
          variant="outline"
          permission={PO_SUPPLIERS.items.edit}
          startAdornment={<Pencil className="size-4" />}
          onClick={editDialog.open}
        >
          Edit
        </Button>
      </CardContent>
      <Dialog
        handle={editDialog}
        icon={Timer}
        title="Edit Purchasing Data"
        description="This purchasing organization's own lead time and minimum order for the item."
        content={(close) => (
          <EditPurchasingDataForm
            supplierId={supplierId}
            itemId={itemId}
            uomSymbol={uomSymbol}
            data={data}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </Card>
  );
};
