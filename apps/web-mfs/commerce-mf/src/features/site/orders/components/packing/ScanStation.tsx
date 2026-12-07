import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useBarcodeScanner, useDialog } from '@vritti/quantum-ui/hooks';
import { useHotkeys } from '@vritti/quantum-ui/hotkeys';
import { PermissionGate } from '@vritti/quantum-ui/PermissionGate';
import { ScanBarcodeButton } from '@vritti/quantum-ui/ScanBarcodeButton';
import { TextField } from '@vritti/quantum-ui/TextField';
import { Typography } from '@vritti/quantum-ui/Typography';
import type { AxiosError } from 'axios';
import { Lock, PackagePlus, ScanBarcode } from 'lucide-react';
import type React from 'react';
import { useState } from 'react';
import { useVerifyOrderPick } from '@/hooks/site/orders';
import type { OrderPackage, OrderPickList, VerifyOrderPickPayload } from '@/schemas/orders';
import { NewPackageDialog } from '../../forms/NewPackageDialog';
import { SealPackageDialog } from '../../forms/SealPackageDialog';
import { packageByLabel } from '../order-packing';
import { PackageTiles } from './PackageTiles';

interface ScanStationProps {
  orderId: string;
  pickList: OrderPickList;
  target: OrderPackage | null;
  hasLeft: boolean;
  editable: boolean;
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

// Where packing happens: the package tiles that choose where scans go, Seal and New Package, and the scan box. A scanned
// package label switches the target here; any other code is packed into the target, one line unit's worth
export const ScanStation: React.FC<ScanStationProps> = ({ orderId, pickList, target, hasLeft, editable, onTarget }) => {
  const packages = pickList.packages;
  const newPackageDialog = useDialog();
  const sealDialog = useDialog();
  const verifyMutation = useVerifyOrderPick();
  const [code, setCode] = useState('');
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const canScan = editable && target !== null;
  const hasItems = !!target && target.items.length > 0;

  const choose = (pkg: OrderPackage) => {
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
      { id: orderId, code: value, packageId: target.id },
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
      mutate: (variables: { id: string } & VerifyOrderPickPayload) => handleScan(variables.code ?? ''),
    },
    toVariables: (scanned) => ({ id: orderId, code: scanned }),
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

  const sealButton = (
    <Button
      key="seal"
      size="sm"
      variant={hasLeft ? 'outline' : 'default'}
      startAdornment={<Lock className="size-3.5" />}
      permission={SITE_ORDERS.packages.edit}
      disabled={!editable || !hasItems}
      disabledTip={
        target ? `Package ${target.sequence} is empty. Scan something into it first.` : 'No open package to seal'
      }
      onClick={sealDialog.open}
    >
      Seal{target ? ` Package ${target.sequence}` : ''}
    </Button>
  );
  const newButton = (
    <Button
      key="new"
      size="sm"
      variant={hasLeft ? 'default' : 'outline'}
      startAdornment={<PackagePlus className="size-3.5" />}
      permission={SITE_ORDERS.packages.add}
      disabled={!editable}
      onClick={newPackageDialog.open}
    >
      New Package
    </Button>
  );

  return (
    <div className="flex flex-col gap-3">
      {editable && !target && (
        <Alert
          variant="warning"
          title="No open package"
          description={
            packages.length === 0
              ? 'Create a package to scan the items into.'
              : 'Every package is sealed. Create a package, or reopen one, to scan the rest in.'
          }
        />
      )}
      <div className="flex flex-col gap-3 rounded-lg border bg-muted/30 p-3">
        <div className="flex items-center gap-3">
          <Typography variant="body2" className="shrink-0 font-medium">
            Scan into
          </Typography>
          <PermissionGate
            permission={SITE_ORDERS.packages.view}
            fallback={({ title }) => (
              <Typography variant="caption" intent="muted" className="min-w-0 flex-1">
                {title}
              </Typography>
            )}
          >
            {packages.length === 0 ? (
              <Typography variant="caption" intent="muted" className="min-w-0 flex-1">
                No packages yet
              </Typography>
            ) : (
              <PackageTiles packages={packages} target={target} disabled={!editable} onChoose={choose} />
            )}
          </PermissionGate>
          {/* The main action sits rightmost: New Package while stock is left, Seal once everything is packed */}
          <div className="flex shrink-0 items-center gap-2">
            {hasLeft ? [sealButton, newButton] : [newButton, sealButton]}
          </div>
        </div>
        <div className="flex items-start gap-2">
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
            permission={SITE_ORDERS.edit}
            disabled={!canScan || verifyMutation.isPending}
          />
          <ScanBarcodeButton scanner={scanner} disabled={!canScan} />
        </div>
        <Typography
          variant="caption"
          intent={feedback ? (feedback.ok ? 'success' : 'error') : 'muted'}
          className="block min-h-4"
        >
          <span aria-live="polite">
            {feedback?.text ??
              'Scan a serial number, lot number or SKU. Switch package with a tile, its number key or its label.'}
          </span>
        </Typography>
      </div>

      <Dialog
        handle={newPackageDialog}
        icon={PackagePlus}
        title="New Package"
        description="Choose a packaging type, or the item's own packaging. Scans go into the new package."
        content={(close) => (
          <NewPackageDialog
            orderId={orderId}
            onSuccess={(created) => {
              onTarget(created.id);
              setFeedback({ ok: true, text: `${created.label} created. Scans now go into it.` });
              close();
            }}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={sealDialog}
        icon={Lock}
        title={target ? `Seal Package ${target.sequence}` : 'Seal Package'}
        description="Weigh the packed package and enter its weight. Its size starts from its packaging type."
        content={(close) =>
          target ? (
            <SealPackageDialog
              orderId={orderId}
              pkg={target}
              onSuccess={() => {
                setFeedback({ ok: true, text: `Package ${target.sequence} sealed.` });
                close();
              }}
              onCancel={close}
            />
          ) : null
        }
      />
    </div>
  );
};
