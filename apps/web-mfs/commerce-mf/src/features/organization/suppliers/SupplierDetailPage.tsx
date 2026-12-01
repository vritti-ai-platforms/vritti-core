import { useQueryClient } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Pencil, Truck } from 'lucide-react';
import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PeopleTab } from '@/features/organization/companies/tabs/people/PeopleTab';
import {
  ORG_SUPPLIER_COUNTS_KEY,
  useDeleteSupplier,
  useSetSupplierActive,
  useSetSupplierPostingBlocked,
  useSetSupplierPurchasingBlocked,
  useSupplier,
  useSupplierCounts,
} from '@/hooks/organization/suppliers';
import { EditSupplierForm } from './forms/EditSupplierForm';
import { ItemsTab } from './tabs/items/ItemsTab';
import { LegalEntitiesTab } from './tabs/legal-entities/LegalEntitiesTab';
import { OverviewTab } from './tabs/OverviewTab';
import { PurchasingOrgsTab } from './tabs/purchasing-orgs/PurchasingOrgsTab';

export const SupplierDetailPage = () => {
  const { id } = useSlugParams('supplierSlug');
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: supplier } = useSupplier(id);
  const { data: counts, isLoading: countsLoading } = useSupplierCounts(id);
  const editDialog = useDialog();
  const confirm = useConfirm();
  const deleteMutation = useDeleteSupplier();
  const setActiveMutation = useSetSupplierActive();
  const setPurchasingBlockedMutation = useSetSupplierPurchasingBlocked();
  const setPostingBlockedMutation = useSetSupplierPostingBlocked();

  const handleDelete = useCallback(async () => {
    const confirmed = await confirm({
      title: `Delete "${supplier.partyName}"?`,
      description:
        'This supplier and what it sells will be permanently removed. A supplier extended to a purchasing organization or legal entity cannot be deleted.',
      confirmLabel: 'Delete',
      variant: 'destructive',
    });
    if (confirmed) {
      deleteMutation.mutate(supplier.id, { onSuccess: () => navigate('..') });
    }
  }, [supplier, confirm, deleteMutation, navigate]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={supplier.partyName}
        description={supplier.code}
        titleSlot={
          <div className="flex flex-wrap items-center gap-2">
            <StatusSwitch
              size="md"
              checked={supplier.isActive}
              permission={ORG_SUPPLIERS.toggle}
              isLoading={setActiveMutation.isPending}
              onCheckedChange={(isActive) => setActiveMutation.mutate({ id: supplier.id, isActive })}
              ariaLabel={`Mark ${supplier.partyName} active`}
            />
            <StatusSwitch
              size="md"
              tone="destructive"
              activeLabel="Purchasing Blocked"
              inactiveLabel="Purchasing Allowed"
              checked={supplier.purchasingBlocked}
              permission={ORG_SUPPLIERS.purchasingBlock}
              isLoading={setPurchasingBlockedMutation.isPending}
              onCheckedChange={(purchasingBlocked) =>
                setPurchasingBlockedMutation.mutate({ id: supplier.id, purchasingBlocked })
              }
              ariaLabel={`Block purchasing from ${supplier.partyName}`}
            />
            <StatusSwitch
              size="md"
              tone="destructive"
              activeLabel="Posting Blocked"
              inactiveLabel="Posting Allowed"
              checked={supplier.postingBlocked}
              permission={ORG_SUPPLIERS.postingBlock}
              isLoading={setPostingBlockedMutation.isPending}
              onCheckedChange={(postingBlocked) =>
                setPostingBlockedMutation.mutate({ id: supplier.id, postingBlocked })
              }
              ariaLabel={`Block posting for ${supplier.partyName}`}
            />
          </div>
        }
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              permission={ORG_SUPPLIERS.edit}
              startAdornment={<Pencil className="size-4" />}
              onClick={editDialog.open}
            >
              Edit
            </Button>
          </div>
        }
      />

      <Tabs
        routeParam="tab"
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: ORG_SUPPLIERS.view,
            content: <OverviewTab supplier={supplier} />,
          },
          {
            value: 'items',
            label: 'Items',
            count: counts?.itemCount,
            countLoading: countsLoading,
            permission: ORG_SUPPLIERS.items.view,
            content: <ItemsTab supplierId={supplier.id} />,
          },
          ...(supplier.partyType === 'COMPANY'
            ? [
                {
                  value: 'persons',
                  label: 'Persons',
                  count: counts?.personCount,
                  countLoading: countsLoading,
                  content: (
                    <PeopleTab
                      companyId={supplier.partyId}
                      onPeopleChange={() =>
                        queryClient.invalidateQueries({ queryKey: ORG_SUPPLIER_COUNTS_KEY(supplier.id) })
                      }
                    />
                  ),
                },
              ]
            : []),
          {
            value: 'purchasing-orgs',
            label: 'Purchasing Orgs',
            count: counts?.purchasingOrgCount,
            countLoading: countsLoading,
            permission: ORG_SUPPLIERS.view,
            content: <PurchasingOrgsTab supplierId={supplier.id} />,
          },
          {
            value: 'legal-entities',
            label: 'Legal Entities',
            count: counts?.legalEntityCount,
            countLoading: countsLoading,
            permission: ORG_SUPPLIERS.view,
            content: <LegalEntitiesTab supplierId={supplier.id} partyId={supplier.partyId} />,
          },
        ]}
      />

      <Dialog
        handle={editDialog}
        icon={Truck}
        title="Edit Supplier"
        description="Update the supplier details."
        className="max-w-3xl"
        content={(close) => <EditSupplierForm supplier={supplier} onSuccess={close} onCancel={close} />}
      />

      <DangerZone
        title="Delete this supplier"
        description="This action cannot be undone. The supplier and its linked supplier items will be permanently removed."
        buttonText="Delete Supplier"
        permission={ORG_SUPPLIERS.delete}
        onClick={handleDelete}
        isLoading={deleteMutation.isPending}
        disabled={deleteMutation.isPending}
      />
    </div>
  );
};
