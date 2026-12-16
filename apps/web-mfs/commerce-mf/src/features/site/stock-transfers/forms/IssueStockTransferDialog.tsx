import { useFeaturePaths } from '@vritti/platform-ui';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { StringCell } from '@vritti/quantum-ui/DataTable';
import { DatePicker } from '@vritti/quantum-ui/DatePicker';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Empty } from '@vritti/quantum-ui/Empty';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Skeleton } from '@vritti/quantum-ui/Skeleton';
import { toast } from '@vritti/quantum-ui/Sonner';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import { zodResolver } from '@vritti/quantum-ui/zod';
import { CheckCircle2, FileText, PackageX, Printer } from 'lucide-react';
import type React from 'react';
import { Suspense, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import {
  useDownloadStockTransferDeliveryNotePdf,
  useIssueStockTransfer,
  useStockTransferIssuePlan,
} from '@/hooks/site/stock-transfers';
import {
  buildIssueStockTransferSchema,
  type CreatedStockTransferIssue,
  type IssueStockTransferFormData,
  type IssueStockTransferPayload,
  type StockTransferDetail,
  StockTransferDocumentTypeValues,
  type StockTransferIssuePlan,
  stockTransferDocumentTypeConfig,
} from '@/schemas/stock-transfers';
import { salesInvoicePath } from '@/utils/featurePaths';
import { openPdf } from '@/utils/openPdf';

interface IssueStockTransferDialogProps {
  transfer: StockTransferDetail;
  onSuccess: () => void;
  onCancel: () => void;
}

const PICK_GRID = 'grid grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_8rem] items-center gap-3';

// The issue the form makes: only the batches with a quantity, only the items with a batch, and the transport document
// once its number is given
function toIssuePayload(transferId: string, data: IssueStockTransferFormData): IssueStockTransferPayload {
  const { transportDocument } = data;
  const transportDocumentNumber = transportDocument.number.trim();
  return {
    id: transferId,
    issueDate: data.issueDate || undefined,
    lines: data.lines.flatMap((line) => {
      const picks = line.picks.filter((pick) => pick.stockQty > 0);
      return picks.length > 0 ? [{ transferItemId: line.transferItemId, picks }] : [];
    }),
    transportDocument:
      transportDocumentNumber && transportDocument.date
        ? {
            number: transportDocumentNumber,
            date: transportDocument.date,
            validUntil: transportDocument.validUntil || undefined,
            vehicleNumber: transportDocument.vehicleNumber.trim() || undefined,
            transporterName: transportDocument.transporterName.trim() || undefined,
            transporterId: transportDocument.transporterId.trim() || undefined,
            distanceKm: transportDocument.distanceKm ?? undefined,
          }
        : undefined,
  };
}

interface IssueFormProps extends IssueStockTransferDialogProps {
  plan: StockTransferIssuePlan;
  onIssued: (issue: CreatedStockTransferIssue) => void;
}

// The issue plan as a form: each open item with its proposed batches oldest expiry first, each quantity editable up to
// what the batch holds and what is left to issue; the document the issue makes, its value at cost against the transport
// document threshold where a rule sets one, and that document, required when the plan's value reaches the threshold
const IssueForm: React.FC<IssueFormProps> = ({ transfer, plan, onIssued, onCancel }) => {
  const fmt = useFormatters();
  const resolver = useMemo(() => zodResolver(buildIssueStockTransferSchema(plan)), [plan]);
  const form = useForm<IssueStockTransferFormData>({
    resolver,
    defaultValues: {
      lines: plan.items.map((item) => ({
        transferItemId: item.transferItemId,
        picks: item.picks.map((pick) => ({ quantId: pick.quantId, stockQty: pick.stockQty })),
      })),
      transportDocument: { number: '', vehicleNumber: '', transporterName: '', transporterId: '' },
    },
  });
  const issueMutation = useIssueStockTransfer({ onSuccess: (response) => onIssued(response.data) });
  const linesError = form.formState.errors.lines;
  const nothingPicked = linesError?.message ?? linesError?.root?.message;
  const document = stockTransferDocumentTypeConfig[plan.documentType];
  const isTaxInvoice = plan.documentType === StockTransferDocumentTypeValues.TAX_INVOICE;
  const transportRule = plan.transportDocument;

  return (
    <Form
      form={form}
      mutation={issueMutation}
      onCancel={onCancel}
      transformSubmit={(data) => toIssuePayload(transfer.id, data)}
    >
      <div className="grid grid-cols-3 gap-4 rounded-lg border bg-muted/30 p-4">
        <DetailField
          label="Document"
          type="string"
          value={<Badge variant={document.variant}>{document.label}</Badge>}
        />
        <DetailField label="Proposed Value at Cost" type="currency" value={plan.valueAtCost} />
        {transportRule ? (
          <DetailField label={`${transportRule.name} Threshold`} type="currency" value={transportRule.threshold} />
        ) : (
          <DetailField label="Transport Document" type="string" value="Not required" />
        )}
      </div>
      {transportRule?.requiredAtCost ? (
        <Alert
          variant="warning"
          title={`${transportRule.name} required`}
          description="The value at cost reaches the threshold. Enter its details below."
        />
      ) : (
        transportRule &&
        isTaxInvoice && (
          <Alert
            variant="info"
            title="The invoice value includes tax"
            description={`If the value with tax reaches the threshold, the ${transportRule.name} is asked for when you issue.`}
          />
        )
      )}
      <DatePicker name="issueDate" label="Issue Date" description="Today when left empty" clearable />
      <div className="flex flex-col gap-3">
        {plan.items.map((item, lineIndex) => (
          <div key={item.transferItemId} className="flex flex-col gap-2 rounded-lg border p-3">
            <div className="flex items-baseline justify-between gap-3">
              <div className="flex min-w-0 flex-col">
                <Typography variant="body2" className="font-medium">
                  {item.item.name}
                </Typography>
                <Typography variant="caption" intent="muted" className="font-mono">
                  {item.item.sku}
                </Typography>
              </div>
              <Typography variant="caption" intent="muted">
                {`${fmt.number(item.remainingStockQty).primary} ${item.item.stockUomSymbol} left to issue`}
              </Typography>
            </div>
            {item.picks.length === 0 ? (
              <Typography variant="caption" intent="muted">
                None of it is in stock here; it stays to issue.
              </Typography>
            ) : (
              <>
                <div className={PICK_GRID}>
                  {['Location', 'Batch', 'Available', 'Unit Cost', 'Issue'].map((heading) => (
                    <Typography key={heading} variant="caption" intent="muted">
                      {heading}
                    </Typography>
                  ))}
                </div>
                {item.picks.map((pick, pickIndex) => (
                  <div key={pick.quantId} className={PICK_GRID}>
                    <StringCell value={pick.locationName} className="line-clamp-1 text-sm" />
                    <span className="truncate text-sm">
                      {pick.lotNumber
                        ? [pick.lotNumber, pick.expiryDate ? `exp. ${fmt.date(pick.expiryDate).primary}` : '']
                            .filter(Boolean)
                            .join(' · ')
                        : 'No batch'}
                    </span>
                    <span className="font-mono text-sm tabular-nums">
                      {`${fmt.number(pick.availableStockQty).primary} ${item.item.stockUomSymbol}`}
                    </span>
                    <span className="font-mono text-sm tabular-nums">{fmt.currency(pick.unitCost).primary}</span>
                    <TextField
                      name={`lines.${lineIndex}.picks.${pickIndex}.stockQty`}
                      type="number"
                      aria-label="Quantity to issue"
                      integer={!item.item.allowDecimal}
                    />
                  </div>
                ))}
              </>
            )}
          </div>
        ))}
      </div>
      {nothingPicked && <Alert variant="destructive" description={nothingPicked} />}
      {transportRule && (
        <FormSection
          title={transportRule.name}
          description={
            transportRule.requiredAtCost
              ? 'Required for this consignment.'
              : 'Needed when the consignment is worth the threshold or more.'
          }
        >
          <div className="grid grid-cols-2 gap-4">
            <TextField name="transportDocument.number" label="Number" placeholder="e.g. 331000123456" />
            <DatePicker name="transportDocument.date" label="Date" />
            <DatePicker name="transportDocument.validUntil" label="Valid Until" clearable />
            <TextField name="transportDocument.vehicleNumber" label="Vehicle Number" placeholder="e.g. KA01AB1234" />
            <TextField name="transportDocument.transporterName" label="Transporter Name" />
            <TextField name="transportDocument.transporterId" label="Transporter ID" />
            <TextField name="transportDocument.distanceKm" label="Distance (km)" type="number" integer positive />
          </div>
        </FormSection>
      )}
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Issuing...">
          Issue Stock
        </Button>
      </DialogActions>
    </Form>
  );
};

// Loads the issue plan into the form; nothing to issue when every item is fully issued or cancelled
const IssuePlanForm: React.FC<Omit<IssueFormProps, 'plan'>> = (props) => {
  const { data: plan } = useStockTransferIssuePlan(props.transfer.id);
  if (plan.items.length === 0) {
    return (
      <Empty
        icon={<PackageX />}
        title="Nothing left to issue"
        description="Every item of this transfer is issued or cancelled."
      />
    );
  }
  return <IssueForm {...props} plan={plan} />;
};

interface IssuedProps {
  issue: CreatedStockTransferIssue;
  onDone: () => void;
}

// What the issue made: the delivery note to print, or the tax invoice raised for it
const Issued: React.FC<IssuedProps> = ({ issue, onDone }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const downloadDeliveryNoteMutation = useDownloadStockTransferDeliveryNotePdf({ onSuccess: openPdf });
  const invoicePath =
    issue.salesInvoiceId && issue.salesInvoiceNumber
      ? salesInvoicePath(featurePaths, { id: issue.salesInvoiceId, invoiceNumber: issue.salesInvoiceNumber })
      : undefined;
  const isDeliveryNote = issue.documentType === StockTransferDocumentTypeValues.DELIVERY_NOTE;

  return (
    <div className="flex flex-col gap-4">
      <Empty
        icon={<CheckCircle2 />}
        title={`Issued ${issue.issueNumber}`}
        description={
          isDeliveryNote
            ? 'The stock is in transit under a delivery note; print it to send with the goods.'
            : `The stock is in transit under tax invoice ${issue.salesInvoiceNumber}; open it to print it.`
        }
      />
      <DialogActions>
        <Button type="button" variant="outline" onClick={onDone}>
          Done
        </Button>
        {isDeliveryNote ? (
          <Button
            type="button"
            startAdornment={<Printer className="size-4" />}
            isLoading={downloadDeliveryNoteMutation.isPending}
            onClick={() => downloadDeliveryNoteMutation.mutate(issue.id)}
          >
            Download Delivery Note
          </Button>
        ) : (
          <Button
            type="button"
            startAdornment={<FileText className="size-4" />}
            disabled={!invoicePath}
            disabledTip="You can't open sales invoices at this site."
            onClick={() => invoicePath && navigate(invoicePath)}
          >
            View Invoice
          </Button>
        )}
      </DialogActions>
    </div>
  );
};

// Issues stock against the transfer from the supplying site, then offers the document the issue made
export const IssueStockTransferDialog: React.FC<IssueStockTransferDialogProps> = ({
  transfer,
  onSuccess,
  onCancel,
}) => {
  const [issued, setIssued] = useState<CreatedStockTransferIssue | null>(null);

  // Toasts the issue with its document, then shows what can be done with it
  const handleIssued = (issue: CreatedStockTransferIssue) => {
    const { label } = stockTransferDocumentTypeConfig[issue.documentType];
    toast.success(`Issued ${issue.issueNumber}`, {
      description: issue.salesInvoiceNumber
        ? `Tax invoice ${issue.salesInvoiceNumber} raised for ${transfer.transferNumber}.`
        : `${label} made for ${transfer.transferNumber}.`,
    });
    setIssued(issue);
  };

  if (issued) return <Issued issue={issued} onDone={onSuccess} />;
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      }
    >
      <IssuePlanForm transfer={transfer} onSuccess={onSuccess} onCancel={onCancel} onIssued={handleIssued} />
    </Suspense>
  );
};
