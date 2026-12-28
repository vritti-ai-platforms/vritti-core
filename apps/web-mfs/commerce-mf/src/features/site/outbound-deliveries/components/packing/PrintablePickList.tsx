import Decimal from '@vritti/quantum-ui/decimal';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { OutboundDeliveryDetail, OutboundDeliveryPickList } from '@/schemas/outbound-deliveries';
import { amountText, amountWithWeight, packingZones } from '../outbound-delivery-packing';

interface PrintablePickListProps {
  delivery: OutboundDeliveryDetail;
  pickList: OutboundDeliveryPickList;
  printedAt: string;
  onAfterPrint: () => void;
}

const SHEET_ID = 'delivery-pick-list-print';

// Printed on its own: the MF doesn't own the host's body or its CSS build, so the sheet carries its own print rules
const PRINT_CSS = `#${SHEET_ID} { display: none; }
@media print {
  body > *:not(#${SHEET_ID}) { display: none !important; }
  #${SHEET_ID} { display: block !important; }
  @page { margin: 12mm; }
}`;

// What is still to pack as a paper pick list, by zone in walking order; it opens the print dialog once mounted
export const PrintablePickList: React.FC<PrintablePickListProps> = ({
  delivery,
  pickList,
  printedAt,
  onAfterPrint,
}) => {
  const fmt = useFormatters();
  const [container] = useState(() => document.createElement('div'));
  const onAfterPrintRef = useRef(onAfterPrint);
  onAfterPrintRef.current = onAfterPrint;

  useEffect(() => {
    container.id = SHEET_ID;
    container.className = 'light';
    const style = document.createElement('style');
    style.textContent = PRINT_CSS;
    document.head.append(style);
    document.body.append(container);
    const done = () => onAfterPrintRef.current();
    window.addEventListener('afterprint', done);
    // Deferred, so a StrictMode remount cancels the first call and the dialog opens once
    const timer = window.setTimeout(() => window.print());
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', done);
      container.remove();
      style.remove();
    };
  }, [container]);

  const zones = packingZones(pickList.lines)
    .map((zone) => ({ ...zone, picks: zone.picks.filter((entry) => entry.left > 0) }))
    .filter((zone) => zone.picks.length > 0);
  const picks = zones.flatMap((zone) => zone.picks);
  const units = picks.reduce((sum, entry) => sum.plus(entry.left), new Decimal(0)).toNumber();

  return createPortal(
    <div className="bg-background p-8 text-sm text-foreground">
      <div className="flex items-start justify-between gap-8 border-foreground border-b-2 pb-4">
        <div>
          <h1 className="font-bold text-2xl">Pick List</h1>
          <p className="mt-1 text-base">
            Outbound Delivery <span className="font-mono font-semibold">{delivery.deliveryNumber}</span>
          </p>
          {delivery.shipToName && <p>{delivery.shipToName}</p>}
        </div>
        <div className="text-right">
          <p>Printed {fmt.dateTime(printedAt).primary}</p>
          <p className="mt-1 font-semibold">
            {fmt.number(units).primary} {pluralize('unit', units)} · {pluralize('line', picks.length, true)} left
          </p>
        </div>
      </div>

      <table className="mt-4 w-full border-collapse">
        <thead>
          <tr className="border-foreground border-b text-left">
            <th className="w-8 py-2" />
            <th className="py-2 pr-4 font-semibold">Bin</th>
            <th className="py-2 pr-4 font-semibold">Item</th>
            <th className="py-2 pr-4 font-semibold">SKU</th>
            <th className="py-2 pr-4 font-semibold">Lot / Serial</th>
            <th className="py-2 text-right font-semibold">Pick</th>
          </tr>
        </thead>
        {zones.map((zone) => (
          <tbody key={zone.key} className="break-inside-avoid">
            <tr>
              <th colSpan={6} className="pt-4 pb-1 text-left font-bold text-base">
                {zone.name ?? 'No zone'}
              </th>
            </tr>
            {zone.picks.map(({ line, pick, left }) => (
              <tr key={pick.allocationId} className="break-inside-avoid border-border border-b align-top">
                <td className="py-2">
                  <span className="block size-4 rounded-sm border border-foreground" />
                </td>
                <td className="py-2 pr-4">{pick.locationPath ?? pick.locationName}</td>
                <td className="py-2 pr-4">
                  <span className="font-medium">{pick.name}</span>
                  {line.name !== pick.name && <span className="block text-xs">for {line.name}</span>}
                </td>
                <td className="py-2 pr-4 font-mono">{pick.sku ?? '—'}</td>
                <td className="py-2 pr-4 font-mono">
                  {pick.serialNumber ? `SN ${pick.serialNumber}` : pick.lotNumber ? `Lot ${pick.lotNumber}` : '—'}
                </td>
                <td className="py-2 text-right font-semibold tabular-nums">
                  {left === pick.quantity ? amountWithWeight(fmt, pick) : amountText(fmt, left, pick.uomSymbol)}
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>,
    container,
  );
};
