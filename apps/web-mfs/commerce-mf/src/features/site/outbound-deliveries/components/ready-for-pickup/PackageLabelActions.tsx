import { RowActions } from '@vritti/quantum-ui/DataTable';
import { Download, Printer } from 'lucide-react';
import type React from 'react';
import { useOutboundDeliveryShipmentLabelFile } from '@/hooks/site/outbound-deliveries';
import type { ShipmentPackage } from '@/schemas/outbound-deliveries';
import { printLabelFile, saveLabelFile, toastLabelRefusal } from '../label-files';

interface PackageLabelActionsProps {
  deliveryId: string;
  shipmentId: string;
  pkg: ShipmentPackage;
  provider: string;
}

// Downloads or prints one package's label, fetched from the courier when pressed
export const PackageLabelActions: React.FC<PackageLabelActionsProps> = ({ deliveryId, shipmentId, pkg, provider }) => {
  const fileMutation = useOutboundDeliveryShipmentLabelFile({ onError: toastLabelRefusal });
  const disabledTip = pkg.awbNumber ? undefined : `${provider} has not given this package a tracking number yet.`;
  const ref = { id: deliveryId, shipmentId, sequence: pkg.sequence };

  return (
    <RowActions
      actions={[
        {
          id: 'download',
          icon: Download,
          label: 'Download Label',
          disabled: !pkg.awbNumber || fileMutation.isPending,
          disabledTip,
          onClick: () =>
            fileMutation.mutate(ref, { onSuccess: (file) => saveLabelFile(file, `label-${pkg.awbNumber}.pdf`) }),
        },
        {
          id: 'print',
          icon: Printer,
          label: 'Print Label',
          disabled: !pkg.awbNumber || fileMutation.isPending,
          disabledTip,
          onClick: () => fileMutation.mutate(ref, { onSuccess: printLabelFile }),
        },
      ]}
    />
  );
};
