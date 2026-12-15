import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { Form } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { PackageX } from 'lucide-react';
import type React from 'react';
import { Suspense, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useReceiveStockTransfer, useStockTransferReceiptPlan } from '@/hooks/site/stock-transfers';
import { useSiteId } from '@/hooks/site/useSiteId';
import { LocationRoleValues } from '@/schemas/locations';
import {
  buildReceiveStockTransferSchema,
  type ReceiveStockTransferFormData,
  type StockTransferDetail,
  type StockTransferReceiptPlanLine,
} from '@/schemas/stock-transfers';
import { LocationSelector } from '@/selectors/location';
import { StockTransferPlanLineLabel } from '../components/StockTransferPlanLineLabel';

interface ReceiveStockTransferDialogProps {
  transfer: StockTransferDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

interface ReceiveFormProps extends ReceiveStockTransferDialogProps {
  plan: StockTransferReceiptPlanLine[];
}

// What is in transit, one row per issued batch, each with the quantity received and where it is put away
const ReceiveForm: React.FC<ReceiveFormProps> = ({ transfer, plan, onSuccess, onCancel }) => {
  const fmt = useFormatters();
  const siteId = useSiteId();
  const resolver = useMemo(() => zodResolver(buildReceiveStockTransferSchema(plan)), [plan]);
  const form = useForm<ReceiveStockTransferFormData>({
    resolver,
    defaultValues: {
      lines: plan.map((line) => ({ issueLineId: line.issueLineId, stockQty: line.inTransitStockQty })),
    },
  });
  const receiveMutation = useReceiveStockTransfer({ onSuccess });
  const linesError = form.formState.errors.lines;
  const nothingReceived = linesError?.message ?? linesError?.root?.message;

  return (
    <Form
      form={form}
      mutation={receiveMutation}
      onCancel={onCancel}
      transformSubmit={(data) => ({
        id: transfer.id,
        receiptDate: data.receiptDate || undefined,
        lines: data.lines.flatMap((line) =>
          line.stockQty > 0 && line.locationId
            ? [{ issueLineId: line.issueLineId, stockQty: line.stockQty, locationId: line.locationId }]
            : [],
        ),
      })}
    >
      <DatePicker name="receiptDate" label="Receipt Date" description="Today when left empty" clearable />
      <div className="flex flex-col gap-3">
        {plan.map((line, index) => (
          <div key={line.issueLineId} className="flex flex-col gap-3 rounded-lg border p-3">
            <div className="flex items-baseline justify-between gap-3">
              <StockTransferPlanLineLabel line={line} />
              <Typography variant="caption" intent="muted">
                {`${fmt.number(line.inTransitStockQty).primary} ${line.item.stockUomSymbol} in transit`}
              </Typography>
            </div>
            <div className="grid grid-cols-[10rem_minmax(0,1fr)] gap-3">
              <TextField
                name={`lines.${index}.stockQty`}
                label={`Received (${line.item.stockUomSymbol})`}
                type="number"
                integer={!line.item.allowDecimal}
              />
              <LocationSelector
                name={`lines.${index}.locationId`}
                label="Put Away At"
                placeholder="Select location"
                siteId={siteId}
                roles={[LocationRoleValues.STORAGE, LocationRoleValues.RESERVED_STORAGE]}
                inventoryItemId={line.item.id}
              />
            </div>
          </div>
        ))}
      </div>
      {nothingReceived && <Alert variant="destructive" description={nothingReceived} />}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Receiving...">
          Receive Stock
        </Button>
      </DialogActions>
    </Form>
  );
};

// Loads what is in transit into the form; nothing to receive when it has all arrived or been written off
const ReceivePlanForm: React.FC<ReceiveStockTransferDialogProps> = (props) => {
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
  return <ReceiveForm {...props} plan={plan} />;
};

// Receives stock in transit to this site into its locations; anything not received stays in transit
export const ReceiveStockTransferDialog: React.FC<ReceiveStockTransferDialogProps> = (props) => (
  <Suspense
    fallback={
      <div className="flex flex-col gap-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    }
  >
    <ReceivePlanForm {...props} />
  </Suspense>
);
