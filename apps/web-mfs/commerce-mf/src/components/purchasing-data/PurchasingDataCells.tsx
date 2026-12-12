import { Badge } from '@vritti/quantum-ui/Badge';
import { cn } from '@vritti/quantum-ui/cn';
import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { CurrencyCell } from '@vritti/quantum-ui/DataTable';
import type React from 'react';
import { PURCHASING_DATA_SCOPE_LABELS, type PurchasingDataScope, PurchasingDataScopeValues } from '@/schemas/suppliers';

const SCOPE_BADGE_VARIANTS = {
  SITE: 'info',
  PURCHASING_ORG: 'secondary',
  ORG: 'outline',
} as const satisfies Record<PurchasingDataScope, string>;

// A value in force at the site, muted when the site does not set it itself; nothing set anywhere reads as a dash
export const ScopedValue: React.FC<{ scope: PurchasingDataScope; isSet: boolean; children: React.ReactNode }> = ({
  scope,
  isSet,
  children,
}) =>
  isSet ? (
    <span className={cn('tabular-nums', scope !== PurchasingDataScopeValues.SITE && 'text-muted-foreground')}>
      {children}
    </span>
  ) : (
    <span className="text-muted-foreground">—</span>
  );

// The site, purchasing org or organization a value comes from, coloured by which of the three it is; a long name
// truncates, in full on hover
export const ScopeBadge: React.FC<{ scope: PurchasingDataScope; name: string; isSet: boolean }> = ({
  scope,
  name,
  isSet,
}) =>
  isSet ? (
    <Badge
      variant={SCOPE_BADGE_VARIANTS[scope]}
      title={`${PURCHASING_DATA_SCOPE_LABELS[scope]}: ${name}`}
      className="max-w-full"
    >
      <span className="min-w-0 truncate">{name}</span>
    </Badge>
  ) : (
    <span className="text-muted-foreground">—</span>
  );

// A price with the unit it buys, e.g. ₹3,125.00 per can; no price reads as a dash
export const UnitPrice: React.FC<{ price: CurrencyValue | null; uomSymbol: string }> = ({ price, uomSymbol }) =>
  price === null ? (
    <CurrencyCell value={null} />
  ) : (
    <span className="inline-flex items-baseline gap-1">
      <CurrencyCell value={price} />
      <span className="text-xs text-muted-foreground">per {uomSymbol}</span>
    </span>
  );
