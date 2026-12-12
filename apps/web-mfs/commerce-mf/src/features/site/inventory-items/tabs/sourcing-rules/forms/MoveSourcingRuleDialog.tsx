import { Button } from '@vritti/quantum-ui/Button';
import { type MoveType, MoveTypeValues } from '@vritti/quantum-ui/DataTable';
import { DateRangePicker } from '@vritti/quantum-ui/DateRangePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form } from '@vritti/quantum-ui/Form';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { windowAround } from '@vritti/quantum-ui/Timeline';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import {
  useMoveSourcingRule,
  useSourcingRuleMoveDefaults,
  useSourcingRuleMovePreview,
} from '@/hooks/site/inventory-items';
import {
  type MoveSourcingRuleFormData,
  moveSourcingRuleSchema,
  type SourcingRuleMoveDefaults,
} from '@/schemas/sourcing-rules';
import { SourcingRuleChangePreview } from '../components/SourcingRuleChangePreview';

export interface SourcingRuleMoveRequest {
  supplierId: string;
  supplierName: string;
  anchorSupplierId: string;
  anchorName: string;
  type: MoveType;
}

interface MoveSourcingRuleDialogProps {
  inventoryItemId: string;
  move: SourcingRuleMoveRequest;
  // the day the order was dragged on
  asOf: string;
  today: string;
  onSuccess: () => void;
  onCancel: () => void;
}

// Confirms a dragged move: by default over the stretch the dragged order holds for (no start or end where it always
// has or always will), either end clearable or movable, showing every supplier whose place changes
export const MoveSourcingRuleDialog: React.FC<MoveSourcingRuleDialogProps> = (props) => {
  const defaults = useSourcingRuleMoveDefaults(props.inventoryItemId, props.asOf);
  if (!defaults.data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-5 w-3/4" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }
  return <MoveSourcingRuleForm {...props} defaults={defaults.data} />;
};

interface MoveSourcingRuleFormProps extends MoveSourcingRuleDialogProps {
  defaults: SourcingRuleMoveDefaults;
}

const MoveSourcingRuleForm: React.FC<MoveSourcingRuleFormProps> = ({
  inventoryItemId,
  move,
  asOf,
  today,
  defaults,
  onSuccess,
  onCancel,
}) => {
  const form = useForm<MoveSourcingRuleFormData>({
    resolver: zodResolver(moveSourcingRuleSchema),
    defaultValues: { from: defaults.from, until: defaults.until },
  });
  const [from, until] = useWatch({ control: form.control, name: ['from', 'until'] });
  const payload = {
    supplierId: move.supplierId,
    anchorSupplierId: move.anchorSupplierId,
    type: move.type,
    from: from ?? null,
    until: until ?? null,
  };
  const preview = useSourcingRuleMovePreview(inventoryItemId, payload);
  const moveMutation = useMoveSourcingRule(inventoryItemId, { onSuccess });

  return (
    <Form form={form} mutation={moveMutation} transformSubmit={() => payload} onCancel={onCancel}>
      <p className="text-sm text-muted-foreground">
        {move.supplierName} goes {move.type === MoveTypeValues.AFTER ? 'right after' : 'right before'} {move.anchorName}{' '}
        for as long as this order holds. Clear the start or the end to apply it beyond that.
      </p>
      <DateRangePicker fromName="from" toName="until" label="Applies" fromClearable toClearable />
      <SourcingRuleChangePreview
        preview={preview.data}
        isLoading={preview.isLoading}
        window={windowAround(from ?? asOf ?? today, 12)}
        today={today}
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Moving...">
          Move
        </Button>
      </DialogActions>
    </Form>
  );
};
