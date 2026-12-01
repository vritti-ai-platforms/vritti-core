import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Package, Pencil } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSupplierItem, useUnlinkSupplierItem } from '@/hooks/organization/suppliers';
import { UpdateSupplierItemDialog } from './forms/UpdateSupplierItemDialog';
import { OverviewTab } from './tabs/OverviewTab';

export const SupplierItemDetailPage = () => {
  const { id: supplierId } = useSlugParams('supplierSlug');
  const { id: itemId } = useSlugParams('itemSlug');
  const { data: item } = useSupplierItem(supplierId, itemId);
  const navigate = useNavigate();
  const editDialog = useDialog();
  // Deleting returns to the supplier's Items tab
  const deleteMutation = useUnlinkSupplierItem(supplierId, {
    onSuccess: () => navigate('../..', { relative: 'path' }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={item.inventoryItemName}
        description={item.supplierItemCode ?? undefined}
        actions={
          <Button
            variant="outline"
            size="sm"
            permission={ORG_SUPPLIERS.items.edit}
            startAdornment={<Pencil className="size-4" />}
            onClick={editDialog.open}
          >
            Edit Item
          </Button>
        }
      />

      <Tabs
        routeParam="tab"
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: ORG_SUPPLIERS.items.view,
            content: <OverviewTab item={item} />,
          },
        ]}
      />

      <Dialog
        handle={editDialog}
        icon={Package}
        title="Edit Supplier Item"
        description="Update the supplier's code, unit, minimum order and lead time for this item."
        content={(close) => (
          <UpdateSupplierItemDialog
            supplierId={supplierId}
            item={item}
            unitLocked={item.priceCount > 0}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />

      <DangerZone
        title="Delete this supplier item"
        description="Its setup at every site is deleted too. The inventory item itself is kept."
        buttonText="Delete Item"
        permission={ORG_SUPPLIERS.items.delete}
        confirm={{
          title: `Delete "${item.inventoryItemName}" (${item.uomSymbol}) from this supplier?`,
          description: 'Its setup at every site is deleted too. The inventory item itself is kept.',
          confirmLabel: 'Delete',
          variant: 'destructive',
        }}
        onClick={() => deleteMutation.mutate(item.id)}
        isLoading={deleteMutation.isPending}
        disabled={!item.canDelete || deleteMutation.isPending}
        warning={`This item has ${pluralize('price', item.priceCount, true)} across ${pluralize('purchasing organization', item.pricedPurchasingOrgCount, true)}. Price history is kept, so only an item that was never priced can be deleted.`}
        showWarning={!item.canDelete}
      />
    </div>
  );
};
