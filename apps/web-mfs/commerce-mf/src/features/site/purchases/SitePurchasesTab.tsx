import { useQueryClient } from '@tanstack/react-query';
import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { Button } from '@vritti/quantum-ui/Button';
import { DataTable, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Plus, ShoppingCart } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePurchaseTableColumns } from '@/components/purchases/usePurchaseTableColumns';
import { usePurchasesTable } from '@/hooks/site/purchases';
import {
  type PurchaseData,
  type PurchaseOwnership,
  PurchaseOwnershipValues,
  purchaseApprovalStatusOptions,
  purchaseOwnershipConfig,
  purchaseStatusFilterOptions,
} from '@/schemas/purchases';
import { PurchasingGroupFilter } from '@/selectors/purchasing-group';
import { SupplierFilter } from '@/selectors/supplier';
import { CreateSitePurchaseDialog } from './forms/CreateSitePurchaseDialog';
import { purchasesBinding } from './purchasesBinding';

const OWNERSHIP_OPTIONS = Object.entries(purchaseOwnershipConfig).map(([value, { label }]) => ({ label, value }));

// The site's purchases, newest first: those it raised — New Purchase raises one with the purchasing organization that
// buys it — or those the purchasing organization raised for it; a row opens its purchase
export const SitePurchasesTab = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createDialog = useDialog();
  // Ownership is a request parameter, not saved with the table: the list opens on all of the site's purchases, narrowed to
  // its own or the central ones when picked
  const [ownership, setOwnership] = useState<PurchaseOwnership | undefined>();
  const purchasesTableQuery = usePurchasesTable(ownership);

  const openPurchase = useCallback(
    (purchase: Pick<PurchaseData, 'id' | 'purchaseNumber'>) =>
      navigate(buildSlug(purchase.purchaseNumber, purchase.id)),
    [navigate],
  );
  const columns = usePurchaseTableColumns({
    viewPermission: SITE_PURCHASES.view,
    showOwner: ownership !== PurchaseOwnershipValues.SITE,
    onView: openPurchase,
  });

  const purchasesTable = useDataTable({
    columns,
    slug: purchasesBinding.tableSlug,
    label: 'purchase',
    query: purchasesTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: purchasesBinding.tableKey }),
  });

  const newPurchaseAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={SITE_PURCHASES.add}
      startAdornment={<Plus className="size-4" />}
      onClick={createDialog.open}
    >
      New Purchase
    </Button>
  );
  const isCentral = ownership === PurchaseOwnershipValues.CENTRAL;

  return (
    <>
      <DataTable
        table={purchasesTable}
        permission={SITE_PURCHASES.view}
        contextBar={
          <>
            <SelectFilter
              key="ownership"
              name="ownership"
              label="Ownership"
              placeholder="All"
              options={OWNERSHIP_OPTIONS}
              value={ownership}
              onChange={(result) =>
                setOwnership(
                  result?.value === PurchaseOwnershipValues.CENTRAL
                    ? PurchaseOwnershipValues.CENTRAL
                    : result?.value === PurchaseOwnershipValues.SITE
                      ? PurchaseOwnershipValues.SITE
                      : undefined,
                )
              }
              mode="context"
            />
            <PurchasingGroupFilter name="purchasingGroupId" label="Group" placeholder="All" multiple mode="context" />
            <SelectFilter
              key="status"
              name="status"
              label="Status"
              multiple
              options={purchaseStatusFilterOptions}
              mode="context"
            />
          </>
        }
        searchConfig={{
          columns: [{ id: 'purchaseNumber', label: 'Purchase Number' }],
          searchAll: true,
        }}
        filters={[
          <SupplierFilter key="supplierId" />,
          <SelectFilter
            key="approvalStatus"
            name="approvalStatus"
            label="Approval"
            multiple
            options={purchaseApprovalStatusOptions}
          />,
        ]}
        toolbarActions={{ actions: newPurchaseAction }}
        emptyStateConfig={{
          icon: ShoppingCart,
          title: 'No purchases',
          description: isCentral
            ? 'Nothing the purchasing organization raised is for this site.'
            : 'Raise a purchase with what the site needs; the purchasing organization buys it.',
          action: isCentral ? undefined : newPurchaseAction,
        }}
      />

      <Dialog
        handle={createDialog}
        icon={ShoppingCart}
        title="New Purchase"
        description="Add the items the site needs next; the purchasing organization chooses the suppliers."
        content={(close) => (
          <CreateSitePurchaseDialog
            onSuccess={(purchase) => {
              close();
              openPurchase(purchase);
            }}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
