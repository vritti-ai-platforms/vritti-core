import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { PermissionGate } from '@vritti/quantum-ui/PermissionGate';
import { ArrowLeftRight } from 'lucide-react';
import type React from 'react';
import { Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStockTransferIssue } from '@/hooks/site/stock-transfers';
import { stockTransferPath } from '@/utils/featurePaths';

// Opens the stock transfer the invoiced issue was made on, read through the issue
const IssueTransferButton: React.FC<{
  issueId: string;
  path: (transfer: { id: string; transferNumber: string }) => string | undefined;
}> = ({ issueId, path }) => {
  const navigate = useNavigate();
  const { data: issue } = useStockTransferIssue(issueId);
  const transferPath = path(issue.transfer);
  return (
    <Button
      size="sm"
      variant="outline"
      startAdornment={<ArrowLeftRight className="size-4" />}
      disabled={!transferPath}
      disabledTip="You can't open stock transfers at this site."
      onClick={() => transferPath && navigate(transferPath)}
    >
      {`Transfer ${issue.transfer.transferNumber}`}
    </Button>
  );
};

// The invoice's source document as a header action; shown only where the site may read stock transfers
export const SalesInvoiceSourceLink: React.FC<{ issueId: string }> = ({ issueId }) => {
  const featurePaths = useFeaturePaths();
  return (
    <PermissionGate permission={SITE_STOCK_TRANSFERS.view} fallback={null}>
      <Suspense fallback={null}>
        <IssueTransferButton issueId={issueId} path={(transfer) => stockTransferPath(featurePaths, transfer)} />
      </Suspense>
    </PermissionGate>
  );
};
