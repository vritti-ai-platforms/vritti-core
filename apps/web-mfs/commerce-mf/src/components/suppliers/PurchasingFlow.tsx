import { DetailField } from '@vritti/quantum-ui/DetailField';
import Decimal from '@vritti/quantum-ui/decimal';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { ChevronRight, FileText, type LucideIcon, PackageCheck, ReceiptText, ScrollText, Truck } from 'lucide-react';
import type React from 'react';
import { Fragment } from 'react';
import {
  type PurchaseFlowStep,
  PurchaseFlowStepValues,
  type PurchaseTypeOption,
  PurchaseTypeValues,
  purchaseFlowStepConfig,
} from '@/schemas/purchases';
import type { SupplierPurchasingTerms } from '@/schemas/supplier-terms';

const STEP_ICONS: Record<PurchaseFlowStep, LucideIcon> = {
  PURCHASE_ORDER: FileText,
  INBOUND_DELIVERY: Truck,
  GOODS_RECEIPT: PackageCheck,
  RECEIVE_WITH_INVOICE: PackageCheck,
  SUPPLIER_INVOICE: ReceiptText,
  SELF_INVOICE: ScrollText,
};

const { PURCHASE_ORDER, INBOUND_DELIVERY, GOODS_RECEIPT, RECEIVE_WITH_INVOICE, SUPPLIER_INVOICE, SELF_INVOICE } =
  PurchaseFlowStepValues;

interface PurchasingFlowProps {
  type: PurchaseTypeOption;
  purchasing: SupplierPurchasingTerms;
}

// The purchase type's documents in order, each carrying the settings that act on it — approval on the purchase order,
// where goods land and wait on the receipt, the match tolerances on the supplier invoice — with the settings the flow
// never reaches set apart and faded
export const PurchasingFlow: React.FC<PurchasingFlowProps> = ({ type, purchasing }) => {
  const fmt = useFormatters();
  const percent = (value: number) => `${fmt.number(value).primary}%`;

  const approval = (
    <>
      <DetailField
        label="Approvers"
        type="string"
        value={purchasing.approvalEnabled ? purchasing.approverNames.join(', ') : 'No approval'}
      />
      {purchasing.approvalEnabled &&
        (new Decimal(purchasing.approvalThreshold.value).isZero() ? (
          <DetailField label="Approval Above" type="string" value="Every purchase order" />
        ) : (
          <DetailField label="Approval Above" type="currency" value={purchasing.approvalThreshold} />
        ))}
    </>
  );
  const receipt = (
    <>
      <DetailField
        label="Quality Check"
        type="string"
        value={purchasing.qualityCheckEnabled ? `Quarantine at ${purchasing.quarantineLocationName}` : 'Off'}
      />
    </>
  );
  const tolerances = (
    <>
      <DetailField label="Price Tolerance" type="string" value={percent(purchasing.priceTolerancePct)} />
      <DetailField
        label="Estimated Price Tolerance"
        type="string"
        value={
          purchasing.estimatedPriceTolerancePct === null
            ? 'Not checked'
            : percent(purchasing.estimatedPriceTolerancePct)
        }
      />
      <DetailField label="Quantity Tolerance" type="string" value={percent(purchasing.qtyTolerancePct)} />
      <DetailField label="Amount Tolerance" type="currency" value={purchasing.amountTolerance} />
    </>
  );
  const settingsAt: Record<PurchaseFlowStep, React.ReactNode> = {
    [PURCHASE_ORDER]: approval,
    [INBOUND_DELIVERY]: (
      <Typography variant="body2" intent="muted">
        Each shipment is announced before it arrives.
      </Typography>
    ),
    [GOODS_RECEIPT]: receipt,
    [RECEIVE_WITH_INVOICE]: (
      <>
        {receipt}
        <Typography variant="body2" intent="muted">
          The invoice posts with the goods, so nothing is matched later.
        </Typography>
      </>
    ),
    [SUPPLIER_INVOICE]: tolerances,
    [SELF_INVOICE]: (
      <Typography variant="body2" intent="muted">
        Drafted from the receipt at the order prices.
      </Typography>
    ),
  };
  const transfer = type.value === PurchaseTypeValues.STOCK_TRANSFER;
  const unused = [
    !type.steps.includes(PURCHASE_ORDER) && {
      key: 'approval',
      reason: 'No purchase order is sent before the goods arrive, so there is nothing to approve.',
      settings: approval,
    },
    transfer && {
      key: 'receipt',
      reason: 'Transferred stock goes straight into stock, without a quality check.',
      settings: receipt,
    },
    !type.steps.includes(SUPPLIER_INVOICE) && {
      key: 'tolerances',
      reason: transfer
        ? 'No supplier invoice is entered; between our companies the supplying site raises it.'
        : 'No supplier invoice is matched against the order and the receipt.',
      settings: tolerances,
    },
  ].filter((group) => group !== false);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Typography variant="subtitle1">{type.label}</Typography>
        <Typography variant="body2" intent="muted">
          {type.description}
        </Typography>
      </div>
      <ol className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
        {type.steps.map((step, index) => {
          const Icon = STEP_ICONS[step];
          return (
            <Fragment key={step}>
              {index > 0 && (
                <ChevronRight
                  aria-hidden
                  className="hidden size-4 shrink-0 self-center text-muted-foreground lg:block"
                />
              )}
              <li className="flex flex-1 flex-col gap-4 rounded-lg border bg-card p-4">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
                    <Icon className="size-4 text-muted-foreground" />
                  </span>
                  <div className="flex flex-col">
                    <Typography variant="caption" intent="muted">{`Step ${index + 1}`}</Typography>
                    <Typography variant="subtitle2">{purchaseFlowStepConfig[step].label}</Typography>
                  </div>
                </div>
                <div className="flex flex-col gap-3">{settingsAt[step]}</div>
              </li>
            </Fragment>
          );
        })}
      </ol>
      {unused.length > 0 && (
        <div className="flex flex-col gap-4 rounded-lg border border-dashed p-4 opacity-60">
          <Typography variant="subtitle2">Not used in this flow</Typography>
          {unused.map((group) => (
            <div key={group.key} className="flex flex-col gap-3">
              <Typography variant="body2" intent="muted">
                {group.reason}
              </Typography>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">{group.settings}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
