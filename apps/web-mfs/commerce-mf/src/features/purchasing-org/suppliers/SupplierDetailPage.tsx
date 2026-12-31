import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Pencil, Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { InternalSupplierBadge } from '@/components/suppliers/InternalSupplierBadge';
import { purchasingTermsOf } from '@/components/suppliers/purchasingTerms';
import { SupplierTermsOverview } from '@/components/suppliers/SupplierTermsOverview';
import {
  useDeleteSupplierPoEnrollment,
  useSetSupplierPoEnrollmentActive,
  useSetSupplierPoEnrollmentBlocked,
  useSupplierPoEnrollment,
  useSupplierPoEnrollmentCounts,
} from '@/hooks/purchasing-org/suppliers';
import { SitePaymentTermsCard } from './components/SitePaymentTermsCard';
import { EditBuyingTermsForm } from './forms/BuyingTermsForm';
import { DeliveryCostsTab } from './tabs/delivery-costs/DeliveryCostsTab';
import { ItemsTab } from './tabs/items/ItemsTab';
import { PriceHistoryTab } from './tabs/prices/PriceHistoryTab';
import { PricesTab } from './tabs/prices/PricesTab';
import { SupplierQuotationsTab } from './tabs/quotations/SupplierQuotationsTab';
import { SourcingRulesTab } from './tabs/sourcing-rules/SourcingRulesTab';

export const SupplierDetailPage = () => {
  const { id } = useSlugParams('supplierSlug');
  const navigate = useNavigate();
  const { data: terms } = useSupplierPoEnrollment(id);
  const { data: counts, isLoading: countsLoading } = useSupplierPoEnrollmentCounts(id);
  const editDialog = useDialog();
  const setActiveMutation = useSetSupplierPoEnrollmentActive();
  const setBlockedMutation = useSetSupplierPoEnrollmentBlocked();
  const deleteMutation = useDeleteSupplierPoEnrollment({ onSuccess: () => navigate('..', { relative: 'path' }) });
  const internalTip = terms.supplyingSite
    ? `${terms.supplyingSite.name} is a site of ours: its catalog prices what it invoices, and a stock transfer has no price`
    : undefined;
  const isInternal = !!terms.supplyingSite;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={terms.partyName}
        description={terms.supplierCode}
        titleSlot={
          <div className="flex flex-wrap items-center gap-2">
            {terms.supplyingSite && <InternalSupplierBadge site={terms.supplyingSite} />}
            <StatusSwitch
              size="md"
              checked={terms.isActive}
              permission={PO_SUPPLIERS.toggle}
              disabled={!terms.isSupplierActive}
              disabledTip="Supplier inactive at organization level"
              isLoading={setActiveMutation.isPending}
              onCheckedChange={(isActive) => setActiveMutation.mutate({ supplierId: id, isActive })}
              ariaLabel={`Mark ${terms.partyName} active in this purchasing organization`}
            />
            <StatusSwitch
              size="md"
              tone="destructive"
              activeLabel="Purchasing Blocked"
              inactiveLabel="Purchasing Allowed"
              checked={terms.purchasingBlocked}
              permission={PO_SUPPLIERS.purchasingBlock}
              disabled={terms.supplierPurchasingBlocked}
              disabledTip="Purchasing is blocked in organisation level"
              isLoading={setBlockedMutation.isPending}
              onCheckedChange={(purchasingBlocked) => setBlockedMutation.mutate({ supplierId: id, purchasingBlocked })}
              ariaLabel={`Block purchasing from ${terms.partyName}`}
            />
            {terms.supplierPurchasingBlocked && <Badge variant="destructive">Blocked by the organization</Badge>}
          </div>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            permission={PO_SUPPLIERS.edit}
            startAdornment={<Pencil className="size-4" />}
            onClick={editDialog.open}
          >
            Edit Terms
          </Button>
        }
      />

      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: PO_SUPPLIERS.view,
            content: (
              <div className="flex flex-col gap-6">
                <SupplierTermsOverview
                  currencyCode={terms.currencyCode}
                  currencyCodes={terms.currencyCodes}
                  paymentTermName={terms.paymentTermName}
                  controls={terms}
                  purchasing={purchasingTermsOf(terms)}
                  ordering={terms}
                />
                {terms.supplyingSite && (
                  <SitePaymentTermsCard
                    supplierId={id}
                    supplyingSite={terms.supplyingSite}
                    paymentTermName={terms.paymentTermName}
                  />
                )}
              </div>
            ),
          },
          {
            value: 'items',
            label: 'Items',
            permission: PO_SUPPLIERS.items.view,
            count: counts?.itemCount,
            countLoading: countsLoading,
            content: <ItemsTab supplierId={id} />,
          },
          {
            value: 'prices',
            label: 'Prices',
            permission: PO_SUPPLIERS.prices.view,
            disabled: isInternal,
            lockTip: internalTip,
            count: counts?.priceCount,
            countLoading: countsLoading,
            content: (
              <PricesTab supplierId={id} currencyCode={terms.currencyCode} currencyCodes={terms.currencyCodes} />
            ),
          },
          {
            value: 'price-history',
            label: 'Price History',
            permission: PO_SUPPLIERS.prices.view,
            disabled: isInternal,
            lockTip: internalTip,
            content: <PriceHistoryTab supplierId={id} currencyCode={terms.currencyCode} />,
          },
          {
            value: 'delivery-costs',
            label: 'Delivery Costs',
            permission: PO_SUPPLIERS.deliveryCosts.view,
            disabled: isInternal,
            lockTip: internalTip,
            content: <DeliveryCostsTab supplierId={id} currencyCode={terms.currencyCode} />,
          },
          {
            value: 'sourcing-rules',
            label: 'Sourcing Rules',
            permission: PO_SUPPLIERS.sourcingRules.view,
            count: counts?.sourcingRuleCount,
            countLoading: countsLoading,
            content: <SourcingRulesTab supplierId={id} />,
          },
          {
            value: 'quotations',
            label: 'Quotations',
            permission: PO_SUPPLIERS.quotations.view,
            disabled: isInternal,
            lockTip: internalTip,
            count: counts?.quotationCount,
            countLoading: countsLoading,
            content: <SupplierQuotationsTab supplierId={id} />,
          },
        ]}
      />

      <Dialog
        handle={editDialog}
        icon={Truck}
        title="Edit Buying Terms"
        description="The terms every site of this purchasing organization buys on, unless it overrides them."
        className="max-w-3xl"
        content={(close) => <EditBuyingTermsForm terms={terms} onSuccess={close} onCancel={close} />}
      />

      <DangerZone
        title="Remove from this purchasing organization"
        description="The supplier stays in the organization; this purchasing organization can no longer order from it."
        buttonText="Remove Supplier"
        permission={PO_SUPPLIERS.delete}
        confirm={{
          title: `Remove "${terms.partyName}" from this purchasing organization?`,
          description:
            'Its site overrides here are removed too. A supplier with orders here cannot be removed; block it instead.',
          confirmLabel: 'Remove',
          variant: 'destructive',
        }}
        onClick={() => deleteMutation.mutateAsync(id)}
        isLoading={deleteMutation.isPending}
        disabled={deleteMutation.isPending}
      />
    </div>
  );
};
