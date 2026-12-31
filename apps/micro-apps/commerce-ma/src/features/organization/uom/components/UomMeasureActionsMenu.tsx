import { useNavigation } from '@react-navigation/native';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { type MenuAction, MenuButton } from '@vritti/quantum-ui-native/MenuButton';
import { useDeleteUomMeasure } from '../../../../hooks/organization/uom-measures';
import type { UomMeasure } from '../../../../types/uom-measures';

interface UomMeasureActionsMenuProps {
  id: string;
  measure: UomMeasure;
  onEdit: () => void;
}

// Renames or deletes a measure of the organization's own, from the detail screen's header
export function UomMeasureActionsMenu({ id, measure, onEdit }: UomMeasureActionsMenuProps) {
  const navigation = useNavigation();
  const [deleteMeasure] = useDeleteUomMeasure();

  const handleDelete = async () => {
    const result = await deleteMeasure({ variables: { id } });
    if (!result.error) navigation.goBack();
  };

  const actions: MenuAction[] = [
    {
      key: 'edit',
      title: 'Rename measure',
      sfSymbol: 'pencil',
      androidIconName: 'ic_menu_edit',
      permission: ORG_UOM.measures.edit,
      onSelect: onEdit,
    },
    {
      key: 'delete',
      title: measure.canDelete ? 'Remove measure' : 'Remove measure (remete its units first)',
      sfSymbol: 'trash',
      androidIconName: 'ic_menu_delete',
      destructive: true,
      disabled: !measure.canDelete,
      permission: ORG_UOM.measures.delete,
      lockedPresentation: 'alert',
      onSelect: handleDelete,
      confirm: { name: measure.name, message: `${measure.name} will be removed. This can't be undone.` },
    },
  ];

  return (
    // ghost, not glass: iOS 26 wraps native header items in its own glass capsule
    <MenuButton actions={actions} variant="ghost" accessibilityLabel="Measure actions" />
  );
}
