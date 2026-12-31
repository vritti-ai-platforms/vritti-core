import { useQueryClient } from '@tanstack/react-query';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { DetailHeader } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { PageContentDetails } from '@vritti/quantum-ui/PageContent';
import { slugify } from '@vritti/quantum-ui/slug';
import { Pencil, Plus, Ruler, Trash2 } from 'lucide-react';
import type React from 'react';
import { MEASURE_UNITS_TABLE_KEY, useMeasureUnitsTable } from '@/hooks/organization/uom';
import { useDeleteUomMeasure, useUomMeasure } from '@/hooks/organization/uom-measures';
import type { UomMeasureData } from '@/schemas/uom-measures';
import { AddMeasureUnitDialog } from '../forms/AddMeasureUnitDialog';
import { EditUomMeasureDialog } from '../forms/EditUomMeasureDialog';
import { UnitsTable } from './UnitsTable';
import { UomMeasureDetailPanelSkeleton } from './UomMeasureDetailPanelSkeleton';

interface UomMeasureDetailPanelProps {
  measureKey: string | null;
  onDeleted: () => void;
}

export const UomMeasureDetailPanel: React.FC<UomMeasureDetailPanelProps> = ({ measureKey, onDeleted }) => {
  const { data: measure, isLoading, isError, refetch } = useUomMeasure(measureKey);

  return (
    <PageContentDetails
      className="flex flex-col"
      isLoading={isLoading}
      loadingContent={<UomMeasureDetailPanelSkeleton />}
      isError={isError}
      errorTitle="Couldn't load this measure"
      onRetry={refetch}
      isEmpty={!measure}
      emptyState={
        <Empty icon={<Ruler />} title="Pick a measure" description="Select a measure to add or remove its units." />
      }
    >
      {measure ? <UomMeasureDetailContent key={measure.key} measure={measure} onDeleted={onDeleted} /> : null}
    </PageContentDetails>
  );
};

interface UomMeasureDetailContentProps {
  measure: UomMeasureData;
  onDeleted: () => void;
}

// A measure's units; one of the organization's own is also renamed and deleted here
const UomMeasureDetailContent: React.FC<UomMeasureDetailContentProps> = ({ measure, onDeleted }) => {
  const queryClient = useQueryClient();
  const unitsTableQuery = useMeasureUnitsTable(measure.key);
  const addDialog = useDialog();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6">
      <DetailHeader
        title={measure.name}
        badges={measure.standardCode === null && <Badge variant="outline">Your own</Badge>}
        description={
          measure.mainUnitSymbol === null
            ? 'Add the unit the others are sized in first.'
            : `Every unit is sized in ${measure.mainUnitSymbol}.`
        }
        actions={
          measure.standardCode === null && measure.id !== null ? (
            <OwnMeasureActions id={measure.id} measure={measure} onDeleted={onDeleted} />
          ) : null
        }
      />
      <div className="min-h-0 flex-1">
        <UnitsTable
          mode="fill"
          slug={`commerce-org-uom-measure-${slugify(measure.key)}-units`}
          label="unit"
          query={unitsTableQuery}
          onStatePush={() => queryClient.invalidateQueries({ queryKey: MEASURE_UNITS_TABLE_KEY(measure.key) })}
          emptyDescription="The first unit you add is the one others are sized in."
          addButton={
            <Button
              size="sm"
              shortcut="n"
              onClick={addDialog.open}
              startAdornment={<Plus className="size-4" />}
              permission={ORG_UOM.add}
            >
              Add Unit
            </Button>
          }
        />
      </div>
      <Dialog
        handle={addDialog}
        icon={Ruler}
        title="Add Unit"
        description={`A unit of ${measure.name.toLowerCase()} the list does not have.`}
        content={(close) => <AddMeasureUnitDialog measure={measure} onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};

const OwnMeasureActions: React.FC<{ id: string; measure: UomMeasureData; onDeleted: () => void }> = ({
  id,
  measure,
  onDeleted,
}) => {
  const confirm = useConfirm();
  const editDialog = useDialog();
  const deleteMutation = useDeleteUomMeasure();

  const handleDelete = () => {
    void confirm({
      title: `Remove "${measure.name}"?`,
      description: 'This measure will be permanently removed.',
      confirmLabel: 'Remove',
      variant: 'destructive',
      onConfirm: () => deleteMutation.mutateAsync(id, { onSuccess: onDeleted }),
    });
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={editDialog.open}
        startAdornment={<Pencil className="size-3.5" />}
        permission={ORG_UOM.measures.edit}
      >
        Rename
      </Button>
      <Button
        variant="destructive"
        size="sm"
        onClick={handleDelete}
        disabled={!measure.canDelete}
        disabledTip="Remove its units first. It must not be used by a property either."
        startAdornment={<Trash2 className="size-3.5" />}
        permission={ORG_UOM.measures.delete}
      >
        Remove
      </Button>
      <Dialog
        handle={editDialog}
        icon={Ruler}
        title="Rename Measure"
        description="Its units and what uses them stay as they are."
        content={(close) => <EditUomMeasureDialog id={id} name={measure.name} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
