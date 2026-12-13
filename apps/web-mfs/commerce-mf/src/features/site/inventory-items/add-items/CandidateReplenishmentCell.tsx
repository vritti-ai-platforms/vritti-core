import { useFormatters } from '@vritti/quantum-ui/hooks';
import { resolveQuantityMessage } from '@vritti/quantum-ui/QuantityField';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import { StockLevelBar } from '@/components/inventory-items/stock-level-bar/StockLevelBar';
import {
  useCandidateReplenishment,
  useCandidateReplenishments,
} from '@/providers/site-items/CandidateReplenishmentsProvider';
import { type CandidateLevel, ReplenishmentMethodValues, replenishmentLevelBounds } from '@/schemas/site-items';
import { CandidateLevelField, type CandidateRowRef, candidateUnit } from './CandidateLevelField';
import { ReplenishmentMethodSwitch } from './ReplenishmentMethodSwitch';

const LEVELS = [
  { field: 'safetyStock', label: 'Safety Stock' },
  { field: 'reorderPoint', label: 'Reorder Point' },
  { field: 'maxStock', label: 'Max Stock' },
] as const satisfies readonly { field: CandidateLevel; label: string }[];

// The method's track and the levels' grid, shared by the header and every cell so their columns line up
const METHOD_TRACK = 'w-52 shrink-0';
const LEVELS_GRID = 'grid min-w-0 flex-1 grid-cols-3 gap-2';

// The Replenishment column's header: what each of the cell's controls is, over the cell's own tracks
export const CandidateReplenishmentHeader = () => (
  <div className="flex w-full gap-3">
    <span className={METHOD_TRACK}>Method</span>
    <div className={LEVELS_GRID}>
      {LEVELS.map((level) => (
        <span key={level.field}>{level.label}</span>
      ))}
    </div>
  </div>
);

// How the site will restock a candidate. Manual (the start, so a ticked row adds without typing) needs nothing more; a
// reorder point takes its three levels, drawn as they are typed on the same gauge the site's Stock column shows, and
// once the row is ticked each level's issue takes the gauge's line, under the level it is about
export const CandidateReplenishmentCell: React.FC<{ row: CandidateRowRef }> = ({ row }) => {
  const chooseMethod = useCandidateReplenishments((state) => state.chooseMethod);
  const fmt = useFormatters();
  const item = row.original;
  const { entry, check } = useCandidateReplenishment(item);
  const onReorderPoint = entry.replenishment === ReplenishmentMethodValues.REORDER_POINT;
  const issues = onReorderPoint && row.getIsSelected() && !check.valid ? check.issues : undefined;
  const unit = candidateUnit(item);
  const bounds = replenishmentLevelBounds({
    safetyStock: entry.safetyStock,
    reorderPoint: entry.reorderPoint,
    allowDecimal: item.uomAllowDecimal,
  });

  return (
    <div className="flex w-full items-start gap-3">
      <div className={METHOD_TRACK}>
        <ReplenishmentMethodSwitch value={entry.replenishment} onChange={(method) => chooseMethod(item.id, method)} />
      </div>
      {onReorderPoint ? (
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className={LEVELS_GRID}>
            {LEVELS.map((level) => (
              <CandidateLevelField key={level.field} row={row} field={level.field} bounds={bounds[level.field]} />
            ))}
          </div>
          {issues ? (
            <div className={LEVELS_GRID} aria-live="polite">
              {LEVELS.map((level) => {
                const issue = issues[level.field];
                const message =
                  issue && resolveQuantityMessage(issue, unit, unit, (v) => String(fmt.number(v).primary));
                return (
                  <Typography
                    key={level.field}
                    variant="caption"
                    intent="error"
                    className="line-clamp-2"
                    title={message}
                  >
                    {message}
                  </Typography>
                );
              })}
            </div>
          ) : (
            <StockLevelBar
              onHand={0}
              replenishment={entry.replenishment}
              safetyStock={entry.safetyStock ?? null}
              reorderPoint={entry.reorderPoint ?? null}
              maxStock={entry.maxStock ?? null}
              uomSymbol={item.uomSymbol}
              preview
              compact
            />
          )}
        </div>
      ) : (
        <Typography variant="body2" intent="muted" className="flex h-8 min-w-0 flex-1 items-center">
          Restocked by hand — no stock levels to keep
        </Typography>
      )}
    </div>
  );
};
