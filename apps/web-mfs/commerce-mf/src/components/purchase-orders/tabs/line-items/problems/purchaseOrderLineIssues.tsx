import { StringCell } from '@vritti/quantum-ui/DataTable';
import type { Issue } from '@vritti/quantum-ui/IssuesIndicator';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { GoodsReceiptStatusBadge } from '@/components/goods-receipts/GoodsReceiptStatusBadge';
import { SupplierBillingStatusBadge } from '@/components/supplier-billing/SupplierBillingStatusBadge';
import { goodsReceiptItemFlagLabels } from '@/schemas/goods-receipts';
import {
  type PurchaseOrderItemData,
  type PurchaseOrderProblem,
  PurchaseOrderProblemSourceValues,
} from '@/schemas/purchase-orders';
import { SUPPLIER_BILLING_HOLD_LABELS } from '@/schemas/supplier-billing';

interface LineIssuesInput {
  line: PurchaseOrderItemData;
  problems: PurchaseOrderProblem[];
  formatDate: (date: string) => string;
  onOpen: (problem: PurchaseOrderProblem) => void;
}

// One problem its document reports, a receipt's flag or an invoice's open hold, opening that document; it is critical
// while it holds up payment
function problemIssue(problem: PurchaseOrderProblem, index: number, onOpen: LineIssuesInput['onOpen']): Issue {
  const receiving = problem.source === PurchaseOrderProblemSourceValues.GOODS_RECEIPT;
  return {
    id: `${problem.source}-${index}`,
    group: receiving ? 'Receiving' : 'Invoice Holds',
    title: receiving ? goodsReceiptItemFlagLabels[problem.code] : SUPPLIER_BILLING_HOLD_LABELS[problem.code],
    detail: problem.lotNumber ? `${problem.detail} Batch ${problem.lotNumber}.` : problem.detail,
    severity: problem.blocksPayment ? 'critical' : 'warning',
    meta: (
      <>
        <StringCell value={problem.documentNumber} mono className="text-xs" />
        {receiving ? (
          <GoodsReceiptStatusBadge status={problem.documentStatus} />
        ) : (
          <SupplierBillingStatusBadge status={problem.documentStatus} />
        )}
      </>
    ),
    onSelect: () => onOpen(problem),
  };
}

// A PO line's issues: purchasing blocked at its site, arriving later than it is needed, and what its receipts flagged
// and its invoices hold
export function purchaseOrderLineIssues({ line, problems, formatDate, onOpen }: LineIssuesInput): Issue[] {
  const issues: Issue[] = [];
  if (line.purchasingBlockedReason !== null) {
    issues.push({
      id: 'purchasing-blocked',
      title: 'Purchasing blocked',
      detail: `Blocked at this site: ${line.purchasingBlockedReason}. The line can be lowered but not raised.`,
      severity: 'critical',
    });
  }
  if (line.missesNeededBy && line.neededBy !== null) {
    issues.push({
      id: 'late-for-need',
      title: 'Late for need',
      detail: `Needed by ${formatDate(line.neededBy)}; the earliest the supplier can deliver is ${formatDate(line.earliestDeliveryDate)}.`,
    });
  }
  return [...issues, ...problems.map((problem, index) => problemIssue(problem, index, onOpen))];
}

// What the line's issues add up to: how many there are and how many holds block payment
export function lineIssuesSummary(issues: Issue[], problems: PurchaseOrderProblem[]): string {
  const count = pluralize('issue', issues.length, true);
  const blocking = problems.filter((problem) => problem.blocksPayment).length;
  return blocking > 0
    ? `${count} to review — ${pluralize('hold', blocking, true)} blocking payment`
    : `${count} to review`;
}
