import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { QuotationStatusBadge } from '@/components/quotations/QuotationStatusBadge';
import type { QuotationDetail } from '@/schemas/quotations';

// A quotation's header: who quoted it, for which purchase, when, in which currency, for how long and where it's posted
export const QuotationOverviewTab = ({ quotation }: { quotation: QuotationDetail }) => (
  <Card>
    <CardHeader>
      <CardTitle>Details</CardTitle>
    </CardHeader>
    <CardContent>
      <div className="grid grid-cols-2 gap-6">
        <DetailField label="Supplier" type="string" value={quotation.supplierName} />
        <DetailField label="Purchase" type="string" mono value={quotation.purchaseNumber} />
        <DetailField label="Quotation Number" type="string" mono value={quotation.quotationNumber} />
        <DetailField label="Quotation Date" type="date" value={quotation.quotationDate} />
        <DetailField label="Currency" type="string" mono value={quotation.currencyCode} />
        <DetailField label="Status" type="string" value={<QuotationStatusBadge status={quotation.status} />} />
        <DetailField label="Valid From" type="date" value={quotation.validFrom} />
        <DetailField label="Valid To" type="date" value={quotation.validTo} />
        <DetailField label="Lines" type="number" value={quotation.items.length} />
        <DetailField label="Posted" type="dateTime" value={quotation.postedAt} />
        <DetailField
          label="Applies To"
          type="string"
          value={
            quotation.postedAt === null
              ? null
              : quotation.postedSites.length > 0
                ? quotation.postedSites.map((site) => site.siteName).join(', ')
                : 'All sites'
          }
        />
        <div className="col-span-2">
          <DetailField label="Note" type="string" value={quotation.note} />
        </div>
      </div>
    </CardContent>
  </Card>
);
