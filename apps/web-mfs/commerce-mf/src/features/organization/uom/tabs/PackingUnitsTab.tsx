import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Package, Plus } from 'lucide-react';
import { UomList } from '../components/UomList';
import { AddPackingUnitDialog } from '../forms/AddPackingUnitDialog';

// The units things are counted and packed in, such as a piece, a strip or a dozen
export const PackingUnitsTab = () => {
  const addDialog = useDialog();
  return (
    <>
      <UomList
        measureKey={undefined}
        actions={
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
