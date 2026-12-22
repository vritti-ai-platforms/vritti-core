import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@vritti/quantum-ui/Button';
import { DataTable, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Plus, ShoppingCart } from 'lucide-react';
import type React from 'react';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  type PurchaseData,
  purchaseApprovalStatusOptions,
  purchaseOwnershipConfig,
  purchaseStatusFilterOptions,
} from '@/schemas/purchases';
import { PurchasingGroupFilter } from '@/selectors/purchasing-group';
import { SiteFilter } from '@/selectors/site';
import type { ProcessingPurchasesBinding } from './bindings';
import { CreatePurchaseDialog } from './forms/CreatePurchaseDialog';
import { PurchasesListActions } from './PurchasesListActions';
import { usePurchaseTableColumns } from './usePurchaseTableColumns';

interface PurchasesTableProps {
  binding: ProcessingPurchasesBinding;
  title: string;
  description: string;
  // Beside the title, such as the purchasing rules a site follows
  titleSlot?: React.ReactNode;
  // Before the header's own actions, such as where the legal entity sets its sites' purchasing rules
  extraActions?: React.ReactNode;
}

const OWNERSHIP_OPTIONS = Object.entries(purchaseOwnershipConfig).map(([value, { label }]) => ({ label, value }));

// The purchasing organization's purchases, newest first — its own or one of its sites', named in Owner; a
// row opens its purchase and New Purchase creates one
export const PurchasesTable: React.FC<PurchasesTableProps> = ({
  binding,
  title,
  description,
  titleSlot,
  extraActions,
}) => {
  const { permissions, SupplierFilter } = binding;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createDialog = useDialog();
  const purchasesTableQuery = binding.processing.useTable();

  const openPurchase = useCallback(
    (purchase: Pick<PurchaseData, 'id' | 'purchaseNumber'>) =>
      navigate(buildSlug(purchase.purchaseNumber, purchase.id)),
    [navigate],
  );

  const columns = usePurchaseTableColumns({
    viewPermission: permissions.view,
    showOwner: true,
    onView: openPurchase,
  });

  const purchasesTable = useDataTable({
    columns,
    slug: binding.tableSlug,
    label: 'purchase',
    query: purchasesTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.tableKey }),
  });

  const newPurchaseAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={permissions.add}
      startAdornment={<Plus className="size-4" />}
      onClick={createDialog.open}
    >
      New Purchase
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={title}
        titleSlot={titleSlot}
        description={description}
        actions={
          <div className="flex items-center gap-2">
            {extraActions}
            <PurchasesListActions binding={binding} />
          </div>
        }
      />
      <DataTable
        table={purchasesTable}
        permission={permissions.view}
        contextBar={
          <>
            <SiteFilter key="siteId" name="siteId" label="Site" placeholder="All" multiple mode="context" />
            <PurchasingGroupFilter name="purchasingGroupId" label="Group" multiple mode="context" />
            <SelectFilter
              key="ownership"
              name="ownership"
              label="Ownership"
              placeholder="All"
              options={OWNERSHIP_OPTIONS}
              mode="context"
            />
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
          <SiteFilter key="raisedBySiteId" name="raisedBySiteId" label="Owner" multiple />,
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
          description: 'Start a purchase with what the site needs; suppliers are chosen when it is sourced.',
          action: newPurchaseAction,
        }}
      />

      <Dialog
        handle={createDialog}
        icon={ShoppingCart}
        title="New Purchase"
        description="Add the items you need next, then choose which suppliers to buy them from."
        content={(close) => (
          <CreatePurchaseDialog
            binding={binding}
            onSuccess={(purchase) => {
              close();
              openPurchase(purchase);
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
