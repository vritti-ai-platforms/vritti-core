import { useQueryClient } from '@tanstack/react-query';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageContent, PageContentDetails } from '@vritti/quantum-ui/PageContent';
import { Package, Plus } from 'lucide-react';
import { PACKING_UNITS_TABLE_KEY, usePackingUnitsTable } from '@/hooks/organization/uom';
import { UnitsTable } from '../components/UnitsTable';
import { AddPackingUnitDialog } from '../forms/AddPackingUnitDialog';

// The units things are counted and packed in, such as a piece, a strip or a dozen
export const PackingUnitsTab = () => {
  const queryClient = useQueryClient();
  const unitsTableQuery = usePackingUnitsTable();
  const addDialog = useDialog();
  return (
    <>
      <PageContent mode="stepper">
        <PageContentDetails>
          <UnitsTable
            slug="commerce-org-uom-packing-units"
            label="packing unit"
            query={unitsTableQuery}
            onStatePush={() => queryClient.invalidateQueries({ queryKey: PACKING_UNITS_TABLE_KEY })}
            emptyDescription="Add a unit the list does not have."
            addButton={
              <Button
                size="sm"
                shortcut="n"
                onClick={addDialog.open}
                startAdornment={<Plus className="size-4" />}
                permission={ORG_UOM.add}
              >
                Add Packing Unit
              </Button>
            }
          />
        </PageContentDetails>
      </PageContent>
      <Dialog
        handle={addDialog}
        icon={Package}
        title="Add Packing Unit"
        description="A unit the list does not have. How many an item packs in one is set on the item."
        content={(close) => <AddPackingUnitDialog onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
