import { LE_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Pencil, Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { InternalSupplierBadge } from '@/components/suppliers/InternalSupplierBadge';
import {
  useDeleteSupplierLeEnrollment,
  useSetSupplierLeEnrollmentActive,
  useSetSupplierLeEnrollmentPaymentBlocked,
  useSetSupplierLeEnrollmentPostingBlocked,
  useSupplierLeEnrollment,
} from '@/hooks/legal-entity/suppliers';
import { paymentMethodLabel } from '@/schemas/payment-methods';
import { EditSupplierLeEnrollmentForm } from './forms/EditSupplierLeEnrollmentForm';
import { PurchasingTermsTab } from './tabs/PurchasingTermsTab';

export const SupplierDetailPage = () => {
  const { id } = useSlugParams('supplierSlug');
  const navigate = useNavigate();
  const { data: supplier } = useSupplierLeEnrollment(id);
  const editDialog = useDialog();
  const setActiveMutation = useSetSupplierLeEnrollmentActive();
  const setPaymentBlockedMutation = useSetSupplierLeEnrollmentPaymentBlocked();
  const setPostingBlockedMutation = useSetSupplierLeEnrollmentPostingBlocked();
  const deleteMutation = useDeleteSupplierLeEnrollment({ onSuccess: () => navigate('..') });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={supplier.partyName}
        description={supplier.supplierCode}
        titleSlot={
          <div className="flex flex-wrap items-center gap-2">
            {supplier.supplyingSite && <InternalSupplierBadge site={supplier.supplyingSite} />}
            <StatusSwitch
              size="md"
              checked={supplier.isActive}
              permission={LE_SUPPLIERS.toggle}
              disabled={!supplier.supplierIsActive}
              disabledTip="Supplier inactive at organization level"
              isLoading={setActiveMutation.isPending}
              onCheckedChange={(isActive) => setActiveMutation.mutate({ supplierId: supplier.supplierId, isActive })}
              ariaLabel={`Mark ${supplier.partyName} active in this legal entity`}
            />
            <StatusSwitch
              size="md"
              tone="destructive"
              activeLabel="Payments Blocked"
              inactiveLabel="Payments Allowed"
              checked={supplier.paymentBlocked}
              permission={LE_SUPPLIERS.paymentBlock}
              disabled={supplier.supplierPostingBlocked}
              disabledTip="Posting is blocked in organisation level"
              isLoading={setPaymentBlockedMutation.isPending}
              onCheckedChange={(paymentBlocked) =>
                setPaymentBlockedMutation.mutate({ supplierId: supplier.supplierId, paymentBlocked })
              }
              ariaLabel={`Block payments to ${supplier.partyName}`}
            />
            <StatusSwitch
              size="md"
              tone="destructive"
              activeLabel="Posting Blocked"
              inactiveLabel="Posting Allowed"
              checked={supplier.postingBlocked}
              permission={LE_SUPPLIERS.postingBlock}
              disabled={supplier.supplierPostingBlocked}
              disabledTip="Posting is blocked in organisation level"
              isLoading={setPostingBlockedMutation.isPending}
              onCheckedChange={(postingBlocked) =>
                setPostingBlockedMutation.mutate({ supplierId: supplier.supplierId, postingBlocked })
              }
              ariaLabel={`Block posting for ${supplier.partyName}`}
            />
          </div>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            permission={LE_SUPPLIERS.edit}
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
            value: 'overview',
            label: 'Overview',
            permission: LE_SUPPLIERS.view,
            content: (
              <Card>
                <CardHeader>
                  <CardTitle>Legal Entity Data</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-6">
                    <DetailField label="Default Payment Term" type="string" value={supplier.defaultPaymentTermName} />
                    <DetailField
                      label="Payment Method"
                      type="string"
                      value={
                        supplier.preferredPaymentMethod ? paymentMethodLabel(supplier.preferredPaymentMethod) : null
                      }
                    />
                    <DetailField label="Pay To" type="string" value={supplier.bankAccountName} />
                    <DetailField label="Bank" type="string" value={supplier.bankName} />
                    <DetailField
                      label="Organization"
                      type="string"
                      className="col-span-2"
                      value={
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant={supplier.supplierIsActive ? 'success' : 'outline'}>
                            {supplier.supplierIsActive ? 'Active' : 'Inactive'}
                          </Badge>
                          {supplier.supplierPurchasingBlocked && (
                            <Badge variant="destructive">Purchasing Blocked</Badge>
                          )}
                          {supplier.supplierPostingBlocked && <Badge variant="destructive">Posting Blocked</Badge>}
                        </div>
                      }
                    />
                  </div>
                </CardContent>
              </Card>
            ),
          },
          {
            value: 'purchasing',
            label: 'Purchasing',
            permission: LE_SUPPLIERS.view,
            content: <PurchasingTermsTab supplierId={supplier.supplierId} />,
          },
        ]}
      />

      <Dialog
        handle={editDialog}
        icon={Truck}
        title="Edit Supplier"
        description="How this legal entity pays the supplier."
        content={(close) => <EditSupplierLeEnrollmentForm supplier={supplier} onSuccess={close} onCancel={close} />}
      />

      <DangerZone
        title="Remove from this legal entity"
        description="The supplier stays in the organization; this legal entity can no longer post its invoices."
        buttonText="Remove Supplier"
        permission={LE_SUPPLIERS.delete}
        confirm={{
          title: `Remove "${supplier.partyName}" from this legal entity?`,
          description: 'A supplier with posted invoices or payments here cannot be removed; block it instead.',
          confirmLabel: 'Remove',
          variant: 'destructive',
        }}
        onClick={() => deleteMutation.mutateAsync(supplier.supplierId)}
        isLoading={deleteMutation.isPending}
        disabled={deleteMutation.isPending}
      />
    </div>
  );
};
