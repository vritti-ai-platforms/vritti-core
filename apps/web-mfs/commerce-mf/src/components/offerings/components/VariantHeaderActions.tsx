import { Button } from '@vritti/quantum-ui/Button';
import type { MenuItem } from '@vritti/quantum-ui/DropdownMenu';
import { DropdownMenu } from '@vritti/quantum-ui/DropdownMenu';
import { MoreVertical, Receipt, RotateCcw, Tag } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { OfferingVariantData } from '@/schemas/offerings';
import { SetVariantTaxClassDialog } from '../forms/SetTaxClassDialog';
import { VariantMrpDialog } from '../forms/VariantMrpDialog';
import type {
  OfferingPermissions,
  UseClearOfferingVariantTaxClass,
  UseSetOfferingVariantTaxClass,
  UseUpdateOfferingVariant,
} from '../types';

interface VariantHeaderActionsProps {
  permissions: OfferingPermissions;
  variant: OfferingVariantData;
  useSetTaxClass: UseSetOfferingVariantTaxClass;
  useClearTaxClass: UseClearOfferingVariantTaxClass;
  useUpdate: UseUpdateOfferingVariant;
}

export const VariantHeaderActions: React.FC<VariantHeaderActionsProps> = ({
  permissions,
  variant,
  useSetTaxClass,
  useClearTaxClass,
  useUpdate,
}) => {
  const clearMutation = useClearTaxClass();

  const items = useMemo<MenuItem[]>(() => {
    const entries: MenuItem[] = [
      {
        type: 'dialog',
        id: 'override',
        label: 'Override Tax Class',
        icon: Receipt,
        permission: permissions.variants.setTaxClass,
        dialog: {
          title: 'Override Tax Class',
          description: `Pins a tax class to ${variant.code}, exempting it from the offering's cascade`,
          content: (close) => (
            <SetVariantTaxClassDialog useSet={useSetTaxClass} variant={variant} onSuccess={close} onCancel={close} />
          ),
        },
      },
    ];
    entries.push({
      type: 'dialog',
      id: 'mrp',
      label: 'Set MRP',
      icon: Tag,
      permission: permissions.variants.edit,
      dialog: {
        title: 'Set MRP',
        description:
          variant.bomLineCount === 1
            ? `The MRP of one ${variant.salesUomName} of ${variant.code} is worked out from the MRP of its item.`
            : `${variant.code} is made of several items, so its MRP is entered here.`,
        content: (close) => (
          <VariantMrpDialog useUpdate={useUpdate} variant={variant} onSuccess={close} onCancel={close} />
        ),
      },
    });
    // Only offered once pinned — rejoining a cascade it never left is meaningless
    if (variant.isTaxClassOverridden) {
      entries.push({
        type: 'item',
        id: 'remove-override',
        label: 'Remove Override',
        icon: RotateCcw,
        permission: permissions.variants.setTaxClass,
        onClick: () => clearMutation.mutate(variant.id),
      });
    }
    return entries;
  }, [variant, useSetTaxClass, useUpdate, clearMutation, permissions.variants.setTaxClass, permissions.variants.edit]);

  return (
    <DropdownMenu
      trigger={{
        children: (
          <Button size="sm" variant="outline" endAdornment={<MoreVertical className="size-4" />}>
            Actions
          </Button>
        ),
      }}
      items={items}
      align="end"
    />
  );
};
