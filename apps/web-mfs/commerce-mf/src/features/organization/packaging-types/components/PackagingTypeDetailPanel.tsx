import { ORG_PACKAGING_TYPES } from '@vritti/commerce-permissions/packaging-types';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { DetailField, DetailHeader, DetailSection } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { PageContentDetails } from '@vritti/quantum-ui/PageContent';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Package, Pencil, Trash2, TriangleAlert } from 'lucide-react';
import type React from 'react';
import { useDeletePackagingType, usePackagingType } from '@/hooks/organization/packaging-types';
import type { PackagingTypeData } from '@/schemas/packaging-types';
import { EditPackagingTypeDialog } from '../forms/EditPackagingTypeDialog';
import { PackagingTypeDetailPanelSkeleton } from './PackagingTypeDetailPanelSkeleton';
import { PackagingTypeItemsSection } from './PackagingTypeItemsSection';

interface PackagingTypeDetailPanelProps {
  packagingTypeId: string | null;
  onDeleted: () => void;
}

export const PackagingTypeDetailPanel: React.FC<PackagingTypeDetailPanelProps> = ({ packagingTypeId, onDeleted }) => {
  const { data: packagingType, isLoading, isError, refetch } = usePackagingType(packagingTypeId);

  return (
    <PageContentDetails
      className="flex flex-col"
      isLoading={!!packagingTypeId && isLoading}
      loadingContent={<PackagingTypeDetailPanelSkeleton />}
      isEmpty={!packagingType}
      emptyState={
        packagingTypeId && isError ? (
          <Empty
            icon={<TriangleAlert />}
            iconColor="destructive"
            title="Couldn't load this packaging type"
            description="Check your connection and try again."
            action={
              <Button variant="outline" size="sm" onClick={() => refetch()}>
                Retry
              </Button>
            }
          />
        ) : (
          <Empty
            icon={<Package />}
            title="Select a packaging type"
            description="Pick a packaging type from the list to see its size and the items it uses."
          />
        )
      }
    >
      {packagingType ? <PackagingTypeDetailContent packagingType={packagingType} onDeleted={onDeleted} /> : null}
    </PageContentDetails>
  );
};

interface PackagingTypeDetailContentProps {
  packagingType: PackagingTypeData;
  onDeleted: () => void;
}

const PackagingTypeDetailContent: React.FC<PackagingTypeDetailContentProps> = ({ packagingType, onDeleted }) => {
  const confirm = useConfirm();
  const editDialog = useDialog();
  const deleteMutation = useDeletePackagingType();

  const handleDelete = async () => {
    const confirmed = await confirm({
      title: `Delete ${packagingType.name}?`,
      description: `${packagingType.name} and its list of packaging items will be permanently removed.`,
      confirmLabel: 'Delete',
      variant: 'destructive',
    });
    if (confirmed) {
      deleteMutation.mutate(packagingType.id, { onSuccess: onDeleted });
    }
  };

  return (
    <div className="space-y-6">
      <DetailHeader
        title={packagingType.name}
        badges={
          <>
            <Badge variant="outline" className="font-mono">
              {packagingType.code}
            </Badge>
            {packagingType.isActive ? (
              <Badge variant="success">Active</Badge>
            ) : (
              <Badge variant="outline">Inactive</Badge>
            )}
          </>
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={editDialog.open}
              startAdornment={<Pencil className="size-3.5" />}
              permission={ORG_PACKAGING_TYPES.edit}
            >
              Edit
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDelete}
              disabled={deleteMutation.isPending}
              isLoading={deleteMutation.isPending}
              startAdornment={<Trash2 className="size-3.5" />}
              permission={ORG_PACKAGING_TYPES.delete}
            >
              Delete
            </Button>
          </>
        }
      />

      <div>
        <Typography variant="overline" intent="muted" className="mb-3 block">
          Size
        </Typography>
        <div className="flex flex-nowrap items-start gap-2 overflow-x-auto">
          <DetailSection wrap>
            <DetailField className="px-4 py-2" label="Length (cm)" type="number" value={packagingType.length} />
            <DetailField className="px-4 py-2" label="Width (cm)" type="number" value={packagingType.width} />
            <DetailField className="px-4 py-2" label="Height (cm)" type="number" value={packagingType.height} />
          </DetailSection>
        </div>
        <Typography variant="caption" intent="muted" className="mt-2 block">
          Fills in the size of a package of this type when it is sealed. The packer can still change it.
        </Typography>
      </div>

      <PackagingTypeItemsSection packagingType={packagingType} />

      <Dialog
        handle={editDialog}
        icon={Package}
        title="Edit Packaging Type"
        description="Changes apply to packages packed from now on."
        content={(close) => (
          <EditPackagingTypeDialog packagingType={packagingType} onSuccess={close} onCancel={close} />
        )}
      />
    </div>
  );
};
