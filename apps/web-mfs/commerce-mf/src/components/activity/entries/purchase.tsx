import type { CommerceActivityOf, PurchaseActivityAction, PurchaseActivityItem } from '@vritti/commerce-activities';
import { ActivityChanges, type ActivityFieldFormat } from '@vritti/platform-ui';
import type { ActivityFeedTone } from '@vritti/quantum-ui/ActivityFeed';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import {
  Ban,
  CalendarCheck,
  CalendarClock,
  Check,
  CircleCheckBig,
  FilePlus,
  FileSearch,
  FileX,
  ListMinus,
  ListPlus,
  PackageCheck,
  Pencil,
  Send,
  SlidersHorizontal,
  StickyNote,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import type React from 'react';

const ITEM_FIELDS = (unit: string): Record<string, ActivityFieldFormat> => ({
  quantity: { label: 'Quantity', type: 'number', suffix: unit },
  purchasingGroup: { label: 'Purchasing group', type: 'ref' },
  neededBy: { label: 'Needed by', type: 'date' },
  defaultOrderDate: { label: 'Order date', type: 'date' },
  notes: { label: 'Note', type: 'text' },
});

const PURCHASE_FIELDS: Record<string, ActivityFieldFormat> = {
  notes: { label: 'Notes', type: 'text' },
  minQuotations: { label: 'Minimum quotations', type: 'number' },
};

// Shows an item's quantity in its stock unit, as the locale writes the number
const ItemQuantity: React.FC<{ quantity: number; unit: string }> = ({ quantity, unit }) => {
  const fmt = useFormatters();
  return (
    <span className="tabular-nums">
      {fmt.number(quantity).primary} {unit}
    </span>
  );
};

// Shows one item an activity names, with its quantity where the activity recorded one
const ItemWithQuantity: React.FC<{ item: PurchaseActivityItem }> = ({ item }) => (
  <>
    <span className="text-foreground">{item.name}</span>
    {item.quantity !== undefined && item.unit !== undefined && (
      <>
        {' · '}
        <ItemQuantity quantity={item.quantity} unit={item.unit} />
      </>
    )}
  </>
);

// Names the items an activity touched: one by name (with its quantity), several by count with each below
function itemsMessage(
  verb: string,
  items: PurchaseActivityItem[],
): { message: React.ReactNode; details?: React.ReactNode } {
  if (items.length === 1) {
    return {
      message: (
        <>
          {verb} <ItemWithQuantity item={items[0]} />
        </>
      ),
    };
  }
  return {
    message: `${verb} ${pluralize('item', items.length, true)}`,
    details: (
      <ul className="flex flex-col gap-0.5">
        {items.map((item) => (
          <li key={item.id}>
            <ItemWithQuantity item={item} />
          </li>
        ))}
      </ul>
    ),
  };
}

// Puts a reason given with an action under it, in quotes
function reasonDetails(reason: string | null): React.ReactNode | undefined {
  return reason ? <span className="italic">“{reason}”</span> : undefined;
}

const ACTION_LOOK: Record<PurchaseActivityAction, { icon: React.ReactNode; tone: ActivityFeedTone }> = {
  'purchase.created': { icon: <FilePlus />, tone: 'neutral' },
  'purchase.notes_changed': { icon: <StickyNote />, tone: 'neutral' },
  'purchase.submitted': { icon: <Send />, tone: 'info' },
  'purchase.withdrawn': { icon: <Undo2 />, tone: 'warning' },
  'purchase.approved': { icon: <Check />, tone: 'success' },
  'purchase.rejected': { icon: <X />, tone: 'destructive' },
  'purchase.quotations_required': { icon: <FileSearch />, tone: 'primary' },
  'purchase.quotations_not_required': { icon: <FileX />, tone: 'warning' },
  'purchase.min_quotations_changed': { icon: <SlidersHorizontal />, tone: 'neutral' },
  'purchase.items_added': { icon: <ListPlus />, tone: 'primary' },
  'purchase.item_changed': { icon: <Pencil />, tone: 'neutral' },
  'purchase.items_removed': { icon: <ListMinus />, tone: 'warning' },
  'purchase.items_needed_by_set': { icon: <CalendarClock />, tone: 'neutral' },
  'purchase.items_order_date_set': { icon: <CalendarCheck />, tone: 'neutral' },
  'purchase.closed': { icon: <PackageCheck />, tone: 'info' },
  'purchase.cancelled': { icon: <Ban />, tone: 'destructive' },
  'purchase.completed': { icon: <CircleCheckBig />, tone: 'success' },
  'purchase.deleted': { icon: <Trash2 />, tone: 'destructive' },
};

// Shows a purchase activity: its icon and tone, what was done, and the details under it
export function purchaseActivityEntry(activity: CommerceActivityOf<'PURCHASE'>): {
  icon: React.ReactNode;
  tone: ActivityFeedTone;
  message: React.ReactNode;
  details?: React.ReactNode;
} {
  return { ...ACTION_LOOK[activity.action], ...purchaseActivityText(activity) };
}

// Returns a purchase activity's words: what was done, and the details under it
function purchaseActivityText(activity: CommerceActivityOf<'PURCHASE'>): {
  message: React.ReactNode;
  details?: React.ReactNode;
} {
  switch (activity.action) {
    case 'purchase.created':
      return { message: 'created the purchase' };
    case 'purchase.notes_changed':
      return {
        message: 'changed the notes',
        details: <ActivityChanges changes={activity.changes} fields={PURCHASE_FIELDS} />,
      };
    case 'purchase.submitted':
      return { message: 'submitted it for approval' };
    case 'purchase.withdrawn':
      return { message: 'withdrew it from approval' };
    case 'purchase.approved':
      return { message: 'approved the purchase' };
    case 'purchase.rejected':
      return { message: 'rejected the purchase', details: reasonDetails(activity.params.reason) };
    case 'purchase.quotations_required':
      return {
        message: `required ${pluralize('posted quotation', activity.params.minQuotations, true)} per item`,
      };
    case 'purchase.quotations_not_required':
      return { message: 'stopped requiring quotations', details: reasonDetails(activity.params.reason) };
    case 'purchase.min_quotations_changed':
      return {
        message: 'changed the minimum quotations',
        details: (
          <>
            <ActivityChanges changes={activity.changes} fields={PURCHASE_FIELDS} />
            {reasonDetails(activity.params.reason)}
          </>
        ),
      };
    case 'purchase.items_added':
      return itemsMessage('added', activity.params.items);
    case 'purchase.item_changed':
      return {
        message: (
          <>
            changed <span className="text-foreground">{activity.params.item.name}</span>
          </>
        ),
        details: <ActivityChanges changes={activity.changes} fields={ITEM_FIELDS(activity.params.unit)} />,
      };
    case 'purchase.items_removed':
      return itemsMessage('removed', activity.params.items);
    case 'purchase.items_needed_by_set':
      return itemsMessage(
        activity.params.neededBy === null ? 'cleared the needed-by date of' : 'set the needed-by date of',
        activity.params.items,
      );
    case 'purchase.items_order_date_set':
      return itemsMessage(
        activity.params.defaultOrderDate === null ? 'cleared the order date of' : 'set the order date of',
        activity.params.items,
      );
    case 'purchase.closed':
      return { message: 'closed it for receiving', details: reasonDetails(activity.params.reason) };
    case 'purchase.cancelled':
      return { message: 'cancelled the purchase', details: reasonDetails(activity.params.reason) };
    case 'purchase.completed':
      return { message: 'completed the purchase: everything received is invoiced' };
    case 'purchase.deleted':
      return { message: 'deleted the purchase' };
  }
}
