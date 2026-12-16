import { Badge } from '@vritti/quantum-ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import type React from 'react';
import {
  expectedDocumentType,
  type StockTransferDetail,
  type StockTransferPartySite,
  StockTransferStatusValues,
  stockTransferDocumentTypeConfig,
} from '@/schemas/stock-transfers';
import { StockTransferProgressCell } from './StockTransferProgressCell';

// A site on the transfer with its code
const siteLabel = (site: StockTransferPartySite) => `${site.name} (${site.code})`;

// A transfer's parties, the document its issues make, and its timeline — the same for every workspace that reads it
export const StockTransferOverview: React.FC<{ transfer: StockTransferDetail }> = ({ transfer }) => {
  const isDraft = transfer.status === StockTransferStatusValues.DRAFT;
  const documentType = expectedDocumentType(transfer);
  const document = documentType ? stockTransferDocumentTypeConfig[documentType] : null;
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-6">
            <DetailField label="From" type="string" value={siteLabel(transfer.supplyingSite)} />
            <DetailField label="To" type="string" value={siteLabel(transfer.receivingSite)} />
            <DetailField
              label="Supplier Tax Reg. No."
              type="string"
              value={transfer.supplyingSite.registrationNumber}
              mono
            />
            <DetailField
              label="Receiver Tax Reg. No."
              type="string"
              value={transfer.receivingSite.registrationNumber}
              mono
            />
            <DetailField label="Internal Supplier" type="string" value={transfer.supplier.name} />
            <DetailField
              label="Purchasing Organization"
              type="string"
              value={`${transfer.purchasingOrganization.name} (${transfer.purchasingOrganization.code})`}
            />
            <DetailField
              label="Issued Under"
              type="string"
              value={
                isDraft
                  ? 'Decided when requested'
                  : document && <Badge variant={document.variant}>{document.label}</Badge>
              }
            />
            <DetailField
              label="Progress"
              type="string"
              value={<StockTransferProgressCell itemCount={transfer.itemCount} progress={transfer.progress} />}
            />
            {transfer.intercompany && (
              <>
                <DetailField label="Markup" type="string" value={`${transfer.intercompany.markupPercent}%`} />
                <DetailField label="Payment Term" type="string" value={transfer.intercompany.paymentTerm.name} />
              </>
            )}
            <DetailField label="Notes" type="string" value={transfer.notes} />
            {transfer.cancelReason && <DetailField label="Cancel Reason" type="string" value={transfer.cancelReason} />}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Timeline</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-6">
            <DetailField label="Created" type="dateTime" value={transfer.createdAt} />
            <DetailField label="Requested" type="dateTime" value={transfer.requestedAt} />
            <DetailField label="Completed" type="dateTime" value={transfer.completedAt} />
            <DetailField label="Cancelled" type="dateTime" value={transfer.cancelledAt} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
