import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { Button } from '@vritti/quantum-ui/Button';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { BookOpen, Pencil } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCatalog, useDeleteCatalog, useSetCatalogActive } from '@/hooks/sales-org/catalogs';
import { EditCatalogDialog } from './forms/CatalogDialog';
import { ListingsTab } from './tabs/ListingsTab';
import { PriceListMembersTab } from './tabs/PriceListMembersTab';
import { PriceRecordsTab } from './tabs/PriceRecordsTab';

export const CatalogDetailPage = () => {
  const { id } = useSlugParams('catalogSlug');
  const navigate = useNavigate();
  const { data: catalog } = useCatalog(id);
  const editDialog = useDialog();
  const deleteMutation = useDeleteCatalog();
  const setActiveMutation = useSetCatalogActive();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={catalog.name}
        description={`${catalog.distributionChannelName} · ${catalog.pricingSchemeName} · ${catalog.currencyCode}`}
        titleSlot={
          <StatusSwitch
            size="md"
            checked={catalog.isActive}
            permission={SO_CATALOGS.toggle}
            isLoading={setActiveMutation.isPending}
            onCheckedChange={(isActive) => setActiveMutation.mutate({ id: catalog.id, isActive })}
            ariaLabel={`Mark ${catalog.name} active`}
          />
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            permission={SO_CATALOGS.edit}
            startAdornment={<Pencil className="size-4" />}
            onClick={editDialog.open}
          >
            Edit
          </Button>
        }
      />

      <Tabs
        tabs={[
          {
            value: 'listings',
            label: 'Listings',
            count: catalog.listingCount,
            permission: SO_CATALOGS.listings.view,
            content: <ListingsTab catalog={catalog} />,
          },
          {
            value: 'price-records',
            label: 'Price Records',
            permission: SO_CATALOGS.priceRecords.view,
            content: <PriceRecordsTab catalog={catalog} />,
          },
          {
            value: 'price-list-members',
            label: 'Price List Members',
            permission: SO_CATALOGS.priceListMembers.view,
            content: <PriceListMembersTab catalog={catalog} />,
          },
        ]}
      />

      <Dialog
        handle={editDialog}
        icon={BookOpen}
        title="Edit Catalog"
        description="Rename the catalog or change how its prices are built. Its channel is fixed."
        content={(close) => <EditCatalogDialog catalog={catalog} onSuccess={close} onCancel={close} />}
      />

      <DangerZone
        title="Delete this catalog"
        description="This removes the catalog with its listings, price records and price list members, and cannot be undone."
        buttonText="Delete Catalog"
        permission={SO_CATALOGS.delete}
        confirm={{
          title: `Delete "${catalog.name}"?`,
          description: `${catalog.name} and everything in it will be permanently removed. This action cannot be undone.`,
          confirmLabel: 'Delete',
          variant: 'destructive',
        }}
        onClick={() =>
          deleteMutation.mutateAsync(catalog.id, { onSuccess: () => navigate('..', { relative: 'path' }) })
        }
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
