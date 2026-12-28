import { useFeaturePaths } from '@vritti/platform-ui';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { FileText } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import { UnitPriceText } from '@/components/prices/UnitPriceText';
import type { PriceTimelineRow, PriceTimelineSpan } from '@/schemas/suppliers';
import { quotationPath } from '@/utils/featurePaths';
import { schemeLabel } from '@/utils/supplierPrice';

interface QuotationPriceDetailsProps {
  row: PriceTimelineRow;
  span: PriceTimelineSpan;
  onClose: () => void;
}

// A price a quotation posted, read-only: it changes only through the quotation, which opens from here
export const QuotationPriceDetails: React.FC<QuotationPriceDetailsProps> = ({ row, span, onClose }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const path = span.quotationId ? quotationPath(featurePaths, { id: span.quotationId }) : undefined;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 py-4">
        <Alert
          variant="info"
          title="Posted by a quotation"
          description="Change this price on the quotation that posted it; unposting the quotation takes the price back."
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <DetailField
            label="Unit Price"
            type="string"
            value={<UnitPriceText unitPrice={span.unitPrice} contentPrice={span.contentPrice} />}
          />
          {row.mrp ? (
            <DetailField label="MRP" type="currency" value={row.mrp} />
          ) : (
            <DetailField label="MRP" type="string" value="Any MRP" />
          )}
          <DetailField label="Valid From" type="date" value={span.validFrom} />
          {span.validTo ? (
            <DetailField label="Valid To" type="date" value={span.validTo} />
          ) : (
            <DetailField label="Valid To" type="string" value="No end" />
          )}
          <DetailField
            label="Applies To"
            type="string"
            value={span.isSiteOwn ? "This site's own price" : 'Every site of the purchasing org'}
          />
          <DetailField label="Free Goods Scheme" type="string" value={schemeLabel(span)} />
        </div>
      </div>
      <DialogActions>
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
        {path && (
          <Button
            type="button"
            startAdornment={<FileText className="size-4" />}
            onClick={() => {
              onClose();
              navigate(path);
            }}
          >
            Open Quotation
          </Button>
        )}
      </DialogActions>
    </div>
  );
};
