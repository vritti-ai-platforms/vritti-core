import { Badge } from '@vritti/quantum-ui/Badge';
import Decimal from '@vritti/quantum-ui/decimal';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { SidePanelListItem } from '@vritti/quantum-ui/PageContent';
import { Progress } from '@vritti/quantum-ui/Progress';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Typography } from '@vritti/quantum-ui/Typography';
import { ListChecks } from 'lucide-react';
import type React from 'react';
import { type OutboundDeliveryPickLine, outboundDeliveryPackingProgress } from '@/schemas/outbound-deliveries';
import { packingZones } from '../outbound-delivery-packing';

interface NotPackedCardProps {
  lines: OutboundDeliveryPickLine[];
  active: boolean;
  onOpen: () => void;
}

// The pick list as one card: how much is left to pack, and each zone's progress in walking order
export const NotPackedCard: React.FC<NotPackedCardProps> = ({ lines, active, onOpen }) => {
  const fmt = useFormatters();
  const zones = packingZones(lines);
  const progress = outboundDeliveryPackingProgress(lines);
  const left = new Decimal(progress.total).minus(progress.packed).toNumber();
  const leftZones = zones.filter((zone) => zone.picks.some((entry) => entry.left > 0));
  const leftLines = leftZones.flatMap((zone) => zone.picks).filter((entry) => entry.left > 0);

  return (
    <SidePanelListItem active={active} onClick={onOpen}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <ListChecks className="size-3.5 shrink-0 text-muted-foreground" />
          <Typography variant="body2" className="truncate font-medium">
            Not packed
          </Typography>
        </div>
        <Badge variant={left > 0 ? 'warning' : 'success'}>
          {left > 0 ? `${fmt.number(left).primary} left` : 'All packed'}
        </Badge>
      </div>
      <Typography variant="caption" intent="muted" className="mt-0.5 block truncate">
        {left > 0
          ? `${pluralize('line', leftLines.length, true)} in ${fmt.number(leftZones.length).primary} of ${pluralize('zone', zones.length, true)}`
          : 'Every unit is in a package'}
      </Typography>
      <div className="mt-2 flex flex-col gap-1">
        {zones.map((zone) => (
          <div key={zone.key} className="flex items-center gap-2">
            <Typography variant="caption" className="w-20 shrink-0 truncate font-medium">
              {zone.name ?? 'No zone'}
            </Typography>
            <Progress
              value={zone.total > 0 ? (zone.packed / zone.total) * 100 : 0}
              variant={zone.packed >= zone.total ? 'success' : 'default'}
              className="h-1 flex-1"
            />
            <Typography variant="caption" intent="muted" className="shrink-0 tabular-nums">
              {fmt.number(zone.packed).primary}/{fmt.number(zone.total).primary}
            </Typography>
          </div>
        ))}
      </div>
    </SidePanelListItem>
  );
};
