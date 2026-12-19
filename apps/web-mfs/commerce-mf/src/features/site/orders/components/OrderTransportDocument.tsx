import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { FileText } from 'lucide-react';
import { useOrderTransportDocument } from '@/hooks/site/orders';
import type { OrderDetail } from '@/schemas/orders';
import { SetTransportDocumentDialog } from '../forms/SetTransportDocumentDialog';

// The transport document a B2B order's next delivery travels with: what the rule of the place it is sent from asks
// for, whether this delivery's value needs it, and the one recorded; nothing where no rule applies
export const OrderTransportDocument = ({ order }: { order: OrderDetail }) => {
  const { data: document } = useOrderTransportDocument(order.id);
  const dialog = useDialog();
  if (!document) return null;
  const recorded = document.number !== null;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="flex items-center gap-2">
          {document.documentName}
          {document.required && !recorded && <Badge variant="warning">Needed before it leaves</Badge>}
          {recorded && <Badge variant="success">Recorded</Badge>}
        </CardTitle>
        <Button
          size="sm"
          variant="outline"
          permission={SITE_ORDERS.edit}
          startAdornment={<FileText className="size-4" />}
          onClick={dialog.open}
        >
          {recorded ? 'Change' : 'Record'}
        </Button>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <DetailField label="Next Delivery Worth" type="currency" value={document.value} />
        <DetailField label="Needed From" type="currency" value={document.threshold} />
        <DetailField label="Number" type="string" mono value={document.number} />
        <DetailField label="Date" type="date" value={document.date} />
      </CardContent>
      <Dialog
        handle={dialog}
        icon={FileText}
        title={`Record ${document.documentName}`}
        description="The next delivery of this order travels with it; the delivery keeps it once it leaves."
        content={(close) => (
          <SetTransportDocumentDialog orderId={order.id} document={document} onSuccess={close} onCancel={close} />
        )}
      />
    </Card>
  );
};
