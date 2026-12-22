import { Alert } from '@vritti/quantum-ui/Alert';
import { Badge } from '@vritti/quantum-ui/Badge';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';
import type { PurchaseReleasePreview } from '@/schemas/purchases';

// What a release names: items (each with all its allocations still to release) or allocations on their own
export type ReleaseUnit = 'item' | 'allocation';

interface ReleasePreviewSummaryProps {
  preview: PurchaseReleasePreview;
  unit: ReleaseUnit;
  // The name of the site a draft is for
  siteName: (siteId: string) => string | undefined;
  // The picked items or allocations with the given ids, by name, as one line
  namesOf: (ids: string[]) => string;
}

// The ids of what a release names, of a draft PO, of those that wait for a direct receipt and of a blocker
export function releasedIds(preview: PurchaseReleasePreview, unit: ReleaseUnit) {
  return unit === 'item'
    ? {
        ofDraft: (draft: PurchaseReleasePreview['drafts'][number]) => draft.itemIds,
        waiting: preview.waitingItemIds,
        blocked: preview.blockers.map((blocker) => blocker.itemId),
      }
    : {
        ofDraft: (draft: PurchaseReleasePreview['drafts'][number]) => draft.allocationIds,
        waiting: preview.waitingAllocationIds,
        blocked: preview.blockers.flatMap((blocker) => (blocker.allocationId === null ? [] : [blocker.allocationId])),
      };
}

// A release preview: the draft POs it joins or makes, what waits for a direct receipt and what keeps any back
export const ReleasePreviewSummary: React.FC<ReleasePreviewSummaryProps> = ({ preview, unit, siteName, namesOf }) => {
  const ids = releasedIds(preview, unit);
  return (
    <>
      {preview.drafts.length > 0 && (
        <div className="flex flex-col gap-2">
          <Typography variant="body2" className="font-medium">
            Draft purchase orders
          </Typography>
          {preview.drafts.map((draft) => (
            <div
              key={`${draft.siteId}-${draft.supplierId}-${draft.purchasingGroupId}-${draft.currencyCode}`}
              className="flex flex-col gap-1 rounded-lg border bg-card p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{draft.supplierName}</span>
                <Badge variant="secondary">{siteName(draft.siteId)}</Badge>
                <Badge variant="outline">{draft.currencyCode}</Badge>
                {draft.isNew ? (
                  <Badge variant="info">New draft</Badge>
                ) : (
                  <Badge variant="secondary">{`Joins ${draft.poNumber}`}</Badge>
                )}
                {draft.needsRate && <Badge variant="warning">Needs a rate</Badge>}
              </div>
              <Typography variant="caption" intent="muted">
                {`${pluralize(unit, ids.ofDraft(draft).length, true)}: ${namesOf(ids.ofDraft(draft))}`}
              </Typography>
            </div>
          ))}
        </div>
      )}
      {ids.waiting.length > 0 && (
        <Alert
          variant="info"
          title={`${pluralize(unit, ids.waiting.length, true)} wait for a direct receipt`}
          description={`${namesOf(ids.waiting)} — their suppliers are received directly or with their invoice, so they are ordered when the goods arrive.`}
        />
      )}
      {preview.blockers.length > 0 && (
        <Alert
          variant="destructive"
          title={`${pluralize(unit, preview.blockers.length, true)} can't be released`}
          description={
            <ul className="list-disc pl-4">
              {preview.blockers.map((blocker) => {
                const id = unit === 'item' || blocker.allocationId === null ? blocker.itemId : blocker.allocationId;
                return (
                  <li key={id}>
                    {`${namesOf([id])}: ${[
                      ...blocker.problems,
                      ...blocker.missingLegalEntities.map(
                        (missing) => `${missing.supplierName} is not set up in the legal entity of the item's site`,
                      ),
                    ].join('; ')}`}
                  </li>
                );
              })}
            </ul>
          }
        />
      )}
    </>
  );
};
