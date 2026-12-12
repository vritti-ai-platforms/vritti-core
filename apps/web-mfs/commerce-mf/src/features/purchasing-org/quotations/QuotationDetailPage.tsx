import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { Button } from '@vritti/quantum-ui/Button';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { FileText, Pencil } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { QuotationProblemLineCount } from '@/components/quotations/QuotationLineProblemBadges';
import { QuotationStatusBadge } from '@/components/quotations/QuotationStatusBadge';
import { useDeleteQuotation, useQuotation, useQuotationCounts } from '@/hooks/purchasing-org/quotations';
import { EditQuotationForm } from './forms/EditQuotationForm';
import { QuotationLinesTab } from './tabs/QuotationLinesTab';
import { QuotationOverviewTab } from './tabs/QuotationOverviewTab';
import { QuotationPostingTab } from './tabs/QuotationPostingTab';

// `quotations/<number~id>` — a supplier's quotation, its lines and its posting as the purchasing organization's prices
export const QuotationDetailPage = () => {
  const { id } = useSlugParams('quotationSlug');
  const navigate = useNavigate();
  const editDialog = useDialog();
  const { data: quotation } = useQuotation(id);
  const { data: counts, isLoading: countsLoading } = useQuotationCounts(id);
  const deleteMutation = useDeleteQuotation({ onSuccess: () => navigate('..', { relative: 'path' }) });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={quotation.quotationNumber}
        titleSlot={
          <div className="flex items-center gap-2">
            <QuotationStatusBadge status={quotation.status} />
            <QuotationProblemLineCount count={quotation.problemLineCount} />
          </div>
        }
        description={quotation.supplierName}
        actions={
          <Button
            variant="outline"
            size="sm"
            permission={PO_QUOTATIONS.edit}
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
            permission: PO_QUOTATIONS.view,
            content: <QuotationOverviewTab quotation={quotation} />,
          },
          {
            value: 'lines',
            label: 'Lines',
            count: counts?.itemCount,
            countLoading: countsLoading,
            permission: PO_QUOTATIONS.view,
            content: <QuotationLinesTab quotation={quotation} />,
          },
          {
            value: 'posting',
            label: 'Posting',
            count: quotation.postedAt ? counts?.postingChangeCount : undefined,
            countLoading: countsLoading,
            permission: PO_QUOTATIONS.view,
            content: <QuotationPostingTab quotation={quotation} />,
          },
        ]}
      />

      <Dialog
        handle={editDialog}
        icon={FileText}
        title="Edit Quotation"
        description="Change the quotation's details."
        className="max-w-2xl"
        content={(close) => <EditQuotationForm quotation={quotation} onSuccess={close} onCancel={close} />}
      />

      <DangerZone
        title="Delete this quotation"
        description="Deletes the quotation. If it's posted, its prices are removed too."
        buttonText="Delete Quotation"
        permission={PO_QUOTATIONS.delete}
        confirm={{
          title: `Delete quotation "${quotation.quotationNumber}"?`,
          description: quotation.postedAt
            ? 'Its prices are removed and the previous prices apply again.'
            : 'The quotation and its lines are deleted.',
          confirmLabel: 'Delete',
          variant: 'destructive',
        }}
        onClick={() => deleteMutation.mutateAsync(quotation.id)}
        isLoading={deleteMutation.isPending}
        disabled={deleteMutation.isPending}
      />
    </div>
  );
};
