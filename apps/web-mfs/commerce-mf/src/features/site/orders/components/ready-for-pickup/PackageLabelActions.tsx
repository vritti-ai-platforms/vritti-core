import { RowActions } from '@vritti/quantum-ui/DataTable';
import { toast } from '@vritti/quantum-ui/Sonner';
import type { AxiosError } from 'axios';
import { Download, Printer } from 'lucide-react';
import type React from 'react';
import { useOrderShipmentLabelFile } from '@/hooks/site/orders';
import type { ShipmentPackage } from '@/schemas/orders';

const UNAVAILABLE = 'Labels Unavailable';
const FILE_KEPT_MS = 120_000;

// Shows a refused label call as the server worded it; the refusal arrives as a file because a file was asked for
async function toastRefusal(error: AxiosError): Promise<void> {
  const data = error.response?.data;
  const problem: unknown =
    data instanceof Blob
      ? await data
          .text()
          .then(JSON.parse)
          .catch(() => null)
      : data;
  if (typeof problem !== 'object' || problem === null) {
    toast.error(UNAVAILABLE);
    return;
  }
  toast.error('label' in problem && typeof problem.label === 'string' ? problem.label : UNAVAILABLE, {
    description: 'detail' in problem && typeof problem.detail === 'string' ? problem.detail : undefined,
  });
}

// Opens the print dialog on the label, loaded into a frame that takes no room on the page
function printFile(file: Blob): void {
  const url = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.className = 'fixed right-0 bottom-0 size-0 border-0';
  frame.src = url;
  frame.addEventListener(
    'load',
    () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    },
    { once: true },
  );
  document.body.append(frame);
  window.setTimeout(() => {
    frame.remove();
    URL.revokeObjectURL(url);
  }, FILE_KEPT_MS);
}

// Saves the label under its tracking number
function saveFile(file: Blob, filename: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

interface PackageLabelActionsProps {
  orderId: string;
  shipmentId: string;
  pkg: ShipmentPackage;
  provider: string;
}

// Downloads or prints one package's label, fetched from the courier when pressed
export const PackageLabelActions: React.FC<PackageLabelActionsProps> = ({ orderId, shipmentId, pkg, provider }) => {
  const fileMutation = useOrderShipmentLabelFile({ onError: toastRefusal });
  const disabledTip = pkg.awbNumber ? undefined : `${provider} has not given this package a tracking number yet.`;
  const ref = { id: orderId, shipmentId, sequence: pkg.sequence };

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
            fileMutation.mutate(ref, { onSuccess: (file) => saveFile(file, `label-${pkg.awbNumber}.pdf`) }),
        },
        {
          id: 'print',
          icon: Printer,
          label: 'Print Label',
          disabled: !pkg.awbNumber || fileMutation.isPending,
          disabledTip,
          onClick: () => fileMutation.mutate(ref, { onSuccess: printFile }),
        },
      ]}
    />
  );
};
