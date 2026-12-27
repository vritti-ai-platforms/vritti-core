import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { RowActions } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import type React from 'react';
import { useDeleteSitePaymentTerm, useSitePaymentTerms } from '@/hooks/purchasing-org/suppliers';
import type { SupplyingSite } from '@/schemas/suppliers';
import { SetSitePaymentTermForm } from '../forms/SetSitePaymentTermForm';

interface SitePaymentTermsCardProps {
  supplierId: string;
  supplyingSite: SupplyingSite;
  // The term every other site's orders carry
  paymentTermName: string;
}

// The receiving sites of our other companies whose orders from one of our own sites carry a payment term of their own
export const SitePaymentTermsCard: React.FC<SitePaymentTermsCardProps> = ({
  supplierId,
  supplyingSite,
  paymentTermName,
}) => {
  const { data: siteTerms, isLoading } = useSitePaymentTerms(supplierId);
  const setDialog = useDialog();
  const deleteMutation = useDeleteSitePaymentTerm(supplierId);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle>Payment Terms by Site</CardTitle>
          <CardDescription>{`Sites of our other companies order on ${paymentTermName} unless they have their own here.`}</CardDescription>
        </div>
        <Button
          size="sm"
          variant="outline"
          permission={PO_SUPPLIERS.edit}
          startAdornment={<Plus className="size-4" />}
          onClick={setDialog.open}
        >
          Set for a Site
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading && <Skeleton className="h-12 w-full" />}
        {siteTerms?.length === 0 && (
          <Typography variant="body2" intent="muted">
            No site has its own payment term.
          </Typography>
        )}
        {siteTerms && siteTerms.length > 0 && (
          <ul className="flex flex-col divide-y">
            {siteTerms.map((term) => (
              <li key={term.siteId} className="flex items-center justify-between gap-4 py-2">
                <Typography variant="body2">{term.siteName}</Typography>
                <div className="flex items-center gap-4">
                  <Typography variant="body2" intent="muted">
                    {term.paymentTermName}
                  </Typography>
                  <RowActions
                    actions={[
                      {
                        id: 'edit',
                        icon: Pencil,
                        label: 'Change',
                        permission: PO_SUPPLIERS.edit,
                        dialog: {
                          title: `Payment Term for ${term.siteName}`,
                          description: `The term its orders from ${supplyingSite.name} carry.`,
                          content: (close) => (
                            <SetSitePaymentTermForm
                              supplierId={supplierId}
                              supplyingSiteId={supplyingSite.id}
                              current={term}
                              onSuccess={close}
                              onCancel={close}
                            />
                          ),
                        },
                      },
                      {
                        id: 'delete',
                        icon: Trash2,
                        label: 'Remove',
                        variant: 'destructive',
                        permission: PO_SUPPLIERS.edit,
                        confirm: {
                          title: `Remove ${term.siteName}'s own payment term?`,
                          description: `Its new orders from ${supplyingSite.name} carry ${paymentTermName}.`,
                          confirmLabel: 'Remove',
                          variant: 'destructive',
                        },
                        onClick: () => deleteMutation.mutateAsync(term.siteId),
                      },
                    ]}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <Dialog
        handle={setDialog}
        icon={Receipt}
        title="Payment Term for a Site"
        description={`The term one site's orders from ${supplyingSite.name} carry instead of ${paymentTermName}.`}
        content={(close) => (
          <SetSitePaymentTermForm
            supplierId={supplierId}
            supplyingSiteId={supplyingSite.id}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </Card>
  );
};
