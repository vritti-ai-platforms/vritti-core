import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useBarcodeScanner, useDialog } from '@vritti/quantum-ui/hooks';
import { useHotkeys } from '@vritti/quantum-ui/hotkeys';
import { PermissionGate } from '@vritti/quantum-ui/PermissionGate';
import { ScanBarcodeButton } from '@vritti/quantum-ui/ScanBarcodeButton';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import type { AxiosError } from 'axios';
import { PackagePlus, Plus, ScanBarcode } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { useVerifyOutboundDeliveryPick } from '@/hooks/site/outbound-deliveries';
import type {
  OutboundDeliveryPackage,
  OutboundDeliveryPickList,
  VerifyOutboundDeliveryPickPayload,
} from '@/schemas/outbound-deliveries';
import { NewPackageDialog } from '../../forms/packing/NewPackageDialog';
import { packageByLabel } from '../outbound-delivery-packing';
import { PackageTiles } from './PackageTiles';

interface ScanStationProps {
  deliveryId: string;
  pickList: OutboundDeliveryPickList;
  target: OutboundDeliveryPackage | null;
  editable: boolean;
  // The step's main action, shown at the right of the row: Complete Packing
  actions?: React.ReactNode;
  onTarget: (packageId: string) => void;
}

interface ScanFeedback {
  ok: boolean;
  text: string;
}

const PACKAGE_KEYS = '1,2,3,4,5,6,7,8,9';

// The problem's detail from a refused call, for the line under the scan box
function errorDetail(error: AxiosError): string | null {
  const data = error.response?.data;
  return typeof data === 'object' && data !== null && 'detail' in data && typeof data.detail === 'string'
    ? data.detail
    : null;
}

// Where packing happens: the package tiles that choose where scans go with New Package after them, the step's action,
// and the scan box. A scanned package label switches the target here; any other code is packed into the target
export const ScanStation: React.FC<ScanStationProps> = ({
  deliveryId,
  pickList,
  target,
  editable,
  actions,
  onTarget,
}) => {
  const packages = pickList.packages;
  const newPackageDialog = useDialog();
  const verifyMutation = useVerifyOutboundDeliveryPick();
  const [code, setCode] = useState('');
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const canScan = editable && target !== null;

  const choose = (pkg: OutboundDeliveryPackage) => {
    onTarget(pkg.id);
    setFeedback({ ok: true, text: `Scans now go into Package ${pkg.sequence}.` });
  };

  // A package label picks the package; anything else is a serial number, lot number or SKU to pack into the target
  const handleScan = (scanned: string) => {
    const value = scanned.trim();
    if (!value) return;
    const labelled = packageByLabel(packages, value);
    if (labelled) {
      if (labelled.sealedAt) {
        setFeedback({ ok: false, text: `Package ${labelled.sequence} is sealed. Reopen it to scan into it.` });
      } else {
        choose(labelled);
      }
      return;
    }
    if (!target) {
      setFeedback({ ok: false, text: 'Create or reopen a package to scan into.' });
      return;
    }
    verifyMutation.mutate(
      { id: deliveryId, code: value, packageId: target.id },
      {
        onSuccess: () => setFeedback({ ok: true, text: `${value} packed into Package ${target.sequence}.` }),
        onError: (error) =>
          setFeedback({
            ok: false,
            text: errorDetail(error) ?? `${value} was not packed into Package ${target.sequence}.`,
          }),
      },
    );
  };

  // The hardware scanner types into the page when no field has focus; its codes go the same way as typed ones
  const scanner = useBarcodeScanner({
    mutation: {
      ...verifyMutation,
      mutate: (variables: { id: string } & VerifyOutboundDeliveryPickPayload) => handleScan(variables.code ?? ''),
    },
    toVariables: (scanned) => ({ id: deliveryId, code: scanned }),
    enabled: canScan,
  });

  // A package's number key makes it the target, outside any field
  useHotkeys(
    PACKAGE_KEYS,
    (event) => {
      const pkg = packages.find((candidate) => candidate.sequence === Number(event.key));
      if (pkg && !pkg.sealedAt) choose(pkg);
    },
    { enabled: editable },
  );

  // New Package sits after the last tile; it is the filled button while the delivery has no package to scan into
  const newButton = (
    <Button
      size="icon-sm"
      variant={packages.length === 0 ? 'default' : 'outline'}
      className="shrink-0"
      aria-label="New Package"
      title="New Package"
      permission={SITE_OUTBOUND_DELIVERIES.packages.add}
      disabled={!editable}
      onClick={newPackageDialog.open}
    >
      <Plus className="size-4" />
    </Button>
  );

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-2 rounded-lg border bg-muted/30 px-3 py-2">
        <div className="flex items-center gap-3">
          <Typography variant="body2" className="shrink-0 font-medium">
            Scan into
          </Typography>
          <PermissionGate
            permission={SITE_OUTBOUND_DELIVERIES.packages.view}
            fallback={({ title }) => (
              <Typography variant="caption" intent="muted" className="min-w-0 flex-1">
                {title}
              </Typography>
            )}
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {packages.length === 0 ? (
                <Typography variant="caption" intent="muted">
                  No packages yet
                </Typography>
              ) : (
                <div className="flex min-w-0">
                  <PackageTiles packages={packages} target={target} disabled={!editable} onChoose={choose} />
                </div>
              )}
              {newButton}
            </div>
          </PermissionGate>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
        <div className="flex items-center gap-2">
          <TextField
            className="flex-1"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter') return;
              event.preventDefault();
              handleScan(code);
              setCode('');
            }}
            startAdornment={<ScanBarcode className="size-4 text-muted-foreground" />}
            placeholder={
              target
                ? `Scan or type a code into Package ${target.sequence}`
                : 'Create or reopen a package to start scanning'
            }
            autoComplete="off"
            aria-label="Scan code"
            permission={SITE_OUTBOUND_DELIVERIES.edit}
            disabled={!canScan || verifyMutation.isPending}
          />
          <ScanBarcodeButton scanner={scanner} disabled={!canScan} />
        </div>
        {feedback && (
          <Typography variant="caption" intent={feedback.ok ? 'success' : 'error'} className="block">
            <span aria-live="polite">{feedback.text}</span>
          </Typography>
        )}
      </div>

      <Dialog
        handle={newPackageDialog}
        icon={PackagePlus}
        title="New Package"
        description="Choose a packaging type, or the item's own packaging. Scans go into the new package."
        content={(close) => (
          <NewPackageDialog
            deliveryId={deliveryId}
            onSuccess={(created) => {
              onTarget(created.id);
              close();
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
