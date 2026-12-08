import { Badge } from '@vritti/quantum-ui/Badge';
import { QUOTATION_STATUS_LABELS, type QuotationStatus, QuotationStatusValues } from '@/schemas/quotations';

export const QuotationStatusBadge = ({ status }: { status: QuotationStatus }) => (
  <Badge variant={status === QuotationStatusValues.POSTED ? 'success' : 'secondary'}>
    {QUOTATION_STATUS_LABELS[status]}
  </Badge>
);
