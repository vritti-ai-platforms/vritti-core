import { importConsignmentActivitySubject } from '@vritti/commerce-activities';
import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { activitySlug } from '@vritti/platform/activity';
import { ActivityTab } from '@vritti/platform-ui';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { useNavigate } from 'react-router-dom';
import { importConsignmentActivityEntry } from '@/components/activity/entries';
import { ImportConsignmentStatusBadge } from '@/components/import-consignments/ImportConsignmentStatusBadge';
import {
  LE_IMPORT_CONSIGNMENT_ACTIVITIES_KEY,
  useDeleteImportConsignment,
  useImportConsignment,
  useImportConsignmentCounts,
} from '@/hooks/legal-entity/import-consignments';
import { ImportConsignmentActions } from './ImportConsignmentActions';
import { CostsTab } from './tabs/CostsTab';
import { DeclarationsTab } from './tabs/DeclarationsTab';
import { DutyTab } from './tabs/DutyTab';
import { GoodsTab } from './tabs/GoodsTab';
import { OverviewTab } from './tabs/OverviewTab';

// `…/import-consignments/<number~id>` — goods travelling together from abroad: what they are, what they cost to bring
// in, the duty on them and what customs assessed
export const ImportConsignmentDetailPage = () => {
  const { id } = useSlugParams('slug');
  const navigate = useNavigate();
  const { data: consignment } = useImportConsignment(id);
  const { data: counts, isLoading: countsLoading } = useImportConsignmentCounts(id);
  const deleteMutation = useDeleteImportConsignment();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={consignment.consignmentNumber}
        titleSlot={<ImportConsignmentStatusBadge status={consignment.status} />}
        description={[consignment.siteName, ...consignment.supplierNames].join(' · ')}
        actions={<ImportConsignmentActions consignment={consignment} />}
      />
      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: LE_IMPORT_CONSIGNMENTS.view,
            content: <OverviewTab consignment={consignment} />,
          },
          {
            value: 'goods',
            label: 'Goods',
            count: counts?.lineCount,
            countLoading: countsLoading,
            permission: LE_IMPORT_CONSIGNMENTS.view,
            content: <GoodsTab consignment={consignment} />,
          },
          {
            value: 'costs',
            label: 'Costs',
            count: counts?.costCount,
            countLoading: countsLoading,
            permission: LE_IMPORT_CONSIGNMENTS.costs.view,
            content: <CostsTab consignment={consignment} />,
          },
          {
            value: 'duty',
            label: 'Duty',
            permission: LE_IMPORT_CONSIGNMENTS.view,
            content: <DutyTab consignment={consignment} />,
          },
          {
            value: 'declarations',
            label: 'Customs Declarations',
            count: counts?.declarationCount,
            countLoading: countsLoading,
            permission: LE_IMPORT_CONSIGNMENTS.declarations.view,
            content: <DeclarationsTab consignment={consignment} />,
          },
          {
            value: 'activity',
            label: 'Activity',
            permission: LE_IMPORT_CONSIGNMENTS.activity.view,
            content: (
              <ActivityTab
                feedPath={`commerce-api/le/import-consignments/${id}/activities`}
                slug={activitySlug('commerce-le', importConsignmentActivitySubject(id))}
                queryKey={LE_IMPORT_CONSIGNMENT_ACTIVITIES_KEY(id)}
                entryOf={importConsignmentActivityEntry}
                emptyDescription="Changes to this import show here."
              />
            ),
          },
        ]}
        defaultValue="overview"
      />
      <DangerZone
        title="Delete Import"
        description="Removes it with its costs and draft customs declaration. Its deliveries stay."
        buttonText="Delete Import"
        permission={LE_IMPORT_CONSIGNMENTS.delete}
        disabled={!consignment.canDelete}
        warning="Goods of it were received, customs assessed it, or an invoice names its costs."
        showWarning={!consignment.canDelete}
        confirm={{
          title: `Delete "${consignment.consignmentNumber}"?`,
          description: 'It is removed with its costs and draft customs declaration. Its deliveries stay.',
          confirmLabel: 'Delete',
          variant: 'destructive',
        }}
        onClick={() => deleteMutation.mutateAsync(consignment.id, { onSuccess: () => navigate('..') })}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
};
