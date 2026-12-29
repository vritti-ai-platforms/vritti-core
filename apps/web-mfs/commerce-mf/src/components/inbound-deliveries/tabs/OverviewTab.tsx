import { useFeaturePaths } from '@vritti/platform-ui';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import type React from 'react';
import { Link } from 'react-router-dom';
import { ImportConsignmentStatusBadge } from '@/components/import-consignments/ImportConsignmentStatusBadge';
import { type InboundDeliveryData, inboundDeliverySourceConfig } from '@/schemas/inbound-deliveries';
import { importConsignmentPath } from '@/utils/featurePaths';
import { InboundDeliveryStatusBadge } from '../InboundDeliveryStatusBadge';

interface OverviewTabProps {
  delivery: InboundDeliveryData;
  showSite: boolean;
}

// The import the delivery arrives on, linked where the workspace has imports, with how far it is
const DeliveryImport: React.FC<{ delivery: InboundDeliveryData }> = ({ delivery }) => {
  const featurePaths = useFeaturePaths();
  const { importConsignmentId, importConsignmentNumber, importConsignmentStatus } = delivery;
  if (importConsignmentId === null || importConsignmentNumber === null || importConsignmentStatus === null) return '—';
  const path = importConsignmentPath(featurePaths, {
    id: importConsignmentId,
    consignmentNumber: importConsignmentNumber,
  });
  return (
    <span className="flex items-center gap-2">
      {path ? (
        <Link to={path} className="font-mono text-primary hover:underline">
          {importConsignmentNumber}
        </Link>
      ) : (
        <span className="font-mono">{importConsignmentNumber}</span>
      )}
      <ImportConsignmentStatusBadge status={importConsignmentStatus} />
    </span>
  );
};

// The delivery's header: who sends it, whether it was announced or belongs to a purchase, when and how it travels, the
// supplier's delivery note, and the purchase orders it carries goods of
export const OverviewTab: React.FC<OverviewTabProps> = ({ delivery, showSite }) => (
  <Card>
    <CardHeader>
      <CardTitle>Details</CardTitle>
    </CardHeader>
    <CardContent>
      <div className="grid grid-cols-2 gap-6">
        <DetailField label="Delivery Number" type="string" mono value={delivery.deliveryNumber} />
        <DetailField label="Supplier" type="string" value={delivery.supplierName} />
        {showSite && <DetailField label="Site" type="string" value={delivery.siteName} />}
        <DetailField label="Status" type="string" value={<InboundDeliveryStatusBadge status={delivery.status} />} />
        <DetailField label="Source" type="string" value={inboundDeliverySourceConfig[delivery.source].label} />
        <DetailField label="Expected Delivery Date" type="date" value={delivery.expectedDeliveryDate} />
        <DetailField label="Carrier" type="string" value={delivery.carrier} />
        <DetailField label="Tracking Number" type="string" mono value={delivery.trackingNumber} />
        <DetailField
          label="Supplier Delivery Note No."
          type="string"
          mono
          value={delivery.supplierDeliveryNoteNumber}
        />
        <DetailField label="Delivery Note Date" type="date" value={delivery.supplierDeliveryNoteDate} />
        <DetailField
          label="Purchase Orders"
          type="string"
          mono
          value={delivery.poNumbers.length > 0 ? delivery.poNumbers.join(', ') : null}
        />
        <DetailField label="Import" type="string" value={<DeliveryImport delivery={delivery} />} />
        <DetailField label="Lines" type="number" value={delivery.lineCount} />
        <DetailField label="Goods Receipts" type="number" value={delivery.goodsReceiptCount} />
        <DetailField label="Created At" type="dateTime" value={delivery.createdAt} />
        <DetailField label="Notes" type="string" value={delivery.notes} className="col-span-2" />
      </div>
    </CardContent>
  </Card>
);
