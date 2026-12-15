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
  purchaseStatusConfig,
  type SitePurchaseView,
  SitePurchaseViewValues,
  sitePurchaseViewConfig,
} from '@/schemas/purchases';
import { SupplierFilter } from '@/selectors/supplier';
import { CreateSitePurchaseDialog } from './forms/CreateSitePurchaseDialog';
import { purchasesBinding } from './purchasesBinding';

const STATUS_OPTIONS = Object.entries(purchaseStatusConfig).map(([value, { label }]) => ({ label, value }));

const VIEW_OPTIONS = Object.entries(sitePurchaseViewConfig).map(([value, { label }]) => ({ label, value }));

// The site's purchases, newest first: those it raised — New Purchase raises one with the purchasing organization that
// buys it — or those the purchasing organization raised for it; a row opens its purchase
export const SitePurchasesTab = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createDialog = useDialog();
  // The view is a request parameter, not saved with the table: the list opens on what the site raised
  const [view, setView] = useState<SitePurchaseView>(SitePurchaseViewValues.RAISED_HERE);
  const purchasesTableQuery = usePurchasesTable(view);

  const openPurchase = useCallback(
    (purchase: Pick<PurchaseData, 'id' | 'purchaseNumber'>) =>
      navigate(buildSlug(purchase.purchaseNumber, purchase.id)),
    [navigate],
  );
  const columns = usePurchaseTableColumns({
    viewPermission: SITE_PURCHASES.view,
    showRaisedBy: view === SitePurchaseViewValues.FOR_THIS_SITE,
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
  const raisedHere = view === SitePurchaseViewValues.RAISED_HERE;

  return (
    <>
      <DataTable
        table={purchasesTable}
        mode="tab"
        permission={SITE_PURCHASES.view}
        contextBar={
          <>
            <SelectFilter
              key="view"
              name="view"
              label="Show"
              options={VIEW_OPTIONS}
              clearable={false}
              value={view}
              onChange={(result) =>
                setView(
                  result?.value === SitePurchaseViewValues.FOR_THIS_SITE
                    ? SitePurchaseViewValues.FOR_THIS_SITE
                    : SitePurchaseViewValues.RAISED_HERE,
                )
              }
              mode="context"
            />
            <SelectFilter key="status" name="status" label="Status" multiple options={STATUS_OPTIONS} mode="context" />
          </>
        }
        searchConfig={{
          columns: [{ id: 'purchaseNumber', label: 'Purchase Number' }],
          searchAll: true,
        }}
        filters={[<SupplierFilter key="supplierId" />]}
        toolbarActions={{ actions: newPurchaseAction }}
        emptyStateConfig={{
          icon: ShoppingCart,
          title: 'No purchases',
          description: raisedHere
            ? 'Raise a purchase with what the site needs; the purchasing organization buys it.'
            : 'Nothing the purchasing organization raised is for this site.',
          action: raisedHere ? newPurchaseAction : undefined,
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
