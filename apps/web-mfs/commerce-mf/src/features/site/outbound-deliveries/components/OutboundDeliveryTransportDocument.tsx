import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { FileText } from 'lucide-react';
import { useOutboundDeliveryTransportDocument } from '@/hooks/site/outbound-deliveries';
import type { OutboundDeliveryDetail } from '@/schemas/outbound-deliveries';
import { SetTransportDocumentDialog } from '../forms/SetTransportDocumentDialog';

// The transport document a delivery to another of our sites travels with: what the rule of the place it is sent from
// asks for, whether its value needs it, and the one recorded; nothing where no rule applies
export const OutboundDeliveryTransportDocument = ({ delivery }: { delivery: OutboundDeliveryDetail }) => {
  const { data: document } = useOutboundDeliveryTransportDocument(delivery.id);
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
          permission={SITE_OUTBOUND_DELIVERIES.edit}
          startAdornment={<FileText className="size-4" />}
          onClick={dialog.open}
        >
          {recorded ? 'Change' : 'Record'}
        </Button>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-6 sm:grid-cols-4">
        <DetailField label="Outbound Delivery Worth" type="currency" value={document.value} />
        <DetailField label="Needed From" type="currency" value={document.threshold} />
        <DetailField label="Number" type="string" mono value={document.number} />
        <DetailField label="Date" type="date" value={document.date} />
      </CardContent>
      <Dialog
        handle={dialog}
        icon={FileText}
        title={`Record ${document.documentName}`}
        description="The outbound delivery travels with it and keeps it once it leaves."
        content={(close) => (
          <SetTransportDocumentDialog deliveryId={delivery.id} document={document} onSuccess={close} onCancel={close} />
        )}
      />
    </Card>
  );
};
