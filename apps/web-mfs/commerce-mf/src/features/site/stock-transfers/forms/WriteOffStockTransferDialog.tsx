import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { RadioGroup } from '@vritti/quantum-ui/RadioGroup';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { TextArea } from '@vritti/quantum-ui/TextArea';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { PackageX } from 'lucide-react';
import type React from 'react';
import { Suspense, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useStockTransferReceiptPlan, useWriteOffStockTransfer } from '@/hooks/site/stock-transfers';
import {
  buildWriteOffStockTransferSchema,
  lossBearerOptions,
  type StockTransferDetail,
  type StockTransferReceiptPlanLine,
  type WriteOffStockTransferFormData,
} from '@/schemas/stock-transfers';
import { StockTransferPlanLineLabel } from '../components/StockTransferPlanLineLabel';

interface WriteOffStockTransferDialogProps {
  transfer: StockTransferDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

interface WriteOffFormProps extends WriteOffStockTransferDialogProps {
  plan: StockTransferReceiptPlanLine[];
}

// What is in transit, one row per issued batch, each with the quantity that will not arrive; nothing is written off by
// default
const WriteOffForm: React.FC<WriteOffFormProps> = ({ transfer, plan, onSuccess, onCancel }) => {
  const fmt = useFormatters();
  const intercompany = transfer.intercompany !== null;
  const resolver = useMemo(
    () => zodResolver(buildWriteOffStockTransferSchema(plan, intercompany)),
    [plan, intercompany],
  );
  const form = useForm<WriteOffStockTransferFormData>({
    resolver,
    defaultValues: { reason: '', lines: plan.map((line) => ({ issueLineId: line.issueLineId, stockQty: 0 })) },
  });
  const writeOffMutation = useWriteOffStockTransfer({ onSuccess });
  const linesError = form.formState.errors.lines;
  const nothingWrittenOff = linesError?.message ?? linesError?.root?.message;

  return (
    <Form
      form={form}
      mutation={writeOffMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: transfer.id,
        reason: data.reason,
        lossBorneBy: data.lossBorneBy,
        lines: data.lines.filter((line) => line.stockQty > 0),
      })}
    >
      <div className="flex flex-col gap-3">
        {plan.map((line, index) => (
          <div
            key={line.issueLineId}
            className="grid grid-cols-[minmax(0,1fr)_10rem] items-center gap-3 rounded-lg border p-3"
          >
            <div className="flex flex-col gap-1">
              <StockTransferPlanLineLabel line={line} />
              <Typography variant="caption" intent="muted">
                {`${fmt.number(line.inTransitStockQty).primary} ${line.item.stockUomSymbol} in transit`}
              </Typography>
            </div>
            <TextField
              name={`lines.${index}.stockQty`}
              label={`Write Off (${line.item.stockUomSymbol})`}
              type="number"
              integer={!line.item.allowDecimal}
            />
          </div>
        ))}
      </div>
      {nothingWrittenOff && <Alert variant="destructive" description={nothingWrittenOff} />}
      {intercompany && <RadioGroup name="lossBorneBy" label="Whose Loss" options={lossBearerOptions} />}
      <TextArea
        name="reason"
        label="Reason"
        placeholder="e.g. Damaged in transit"
        description="Saved with the write-off"
      />
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" variant="destructive" loadingText="Writing off...">
          Write Off
        </Button>
      </DialogActions>
    </Form>
  );
};

// Loads what is in transit into the form; nothing to write off when it has all arrived or been written off
const WriteOffPlanForm: React.FC<WriteOffStockTransferDialogProps> = (props) => {
  const { data: plan } = useStockTransferReceiptPlan(props.transfer.id);
  if (plan.length === 0) {
    return (
      <Empty
        icon={<PackageX />}
        title="Nothing in transit"
        description="Everything issued has been received or written off."
      />
    );
  }
  return <WriteOffForm {...props} plan={plan} />;
};

// Writes off stock in transit to this site that will not arrive, with the reason saved
export const WriteOffStockTransferDialog: React.FC<WriteOffStockTransferDialogProps> = (props) => (
  <Suspense
    fallback={
      <div className="flex flex-col gap-3">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    }
  >
    <WriteOffPlanForm {...props} />
  </Suspense>
);
