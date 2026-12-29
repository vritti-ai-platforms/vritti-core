import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import type React from 'react';
import { ImportConsignmentStatusBadge } from '@/components/import-consignments/ImportConsignmentStatusBadge';
import { IMPORT_DELIVERY_TERMS_OPTIONS, type ImportConsignment } from '@/schemas/import-consignments';

interface OverviewTabProps {
  consignment: ImportConsignment;
}

// How a consignment travels, what it was bought under and what customs assessed it by
export const OverviewTab: React.FC<OverviewTabProps> = ({ consignment }) => (
  <Card>
    <CardHeader>
      <CardTitle>Details</CardTitle>
    </CardHeader>
    <CardContent className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      <DetailField label="Import Number" type="string" mono value={consignment.consignmentNumber} />
      <DetailField label="Status" type="string" value={<ImportConsignmentStatusBadge status={consignment.status} />} />
      <DetailField label="Site" type="string" value={consignment.siteName} />
      <DetailField
        label="Imported Into"
        type="string"
        value={`${countryFlag(consignment.countryCode)} ${consignment.countryCode}`}
      />
      <DetailField label="Suppliers" type="string" value={consignment.supplierNames.join(', ')} />
      <DetailField label="Inbound Deliveries" type="string" mono value={consignment.deliveryNumbers.join(', ')} />
      <DetailField
        label="Delivery Terms"
        type="string"
        value={IMPORT_DELIVERY_TERMS_OPTIONS.find((option) => option.value === consignment.deliveryTerms)?.label}
      />
      <DetailField label="Place of the Terms" type="string" value={consignment.deliveryTermsPlace} />
      <DetailField label="Transport Document" type="string" mono value={consignment.transportDocumentNumber} />
      <DetailField label="Expected Arrival" type="date" value={consignment.expectedArrivalDate} />
      <DetailField label="Customs Declaration" type="string" mono value={consignment.declarationNumber} />
      <DetailField label="Created At" type="dateTime" value={consignment.createdAt} />
      <DetailField label="Notes" type="string" value={consignment.notes} className="sm:col-span-2 lg:col-span-3" />
    </CardContent>
  </Card>
);
