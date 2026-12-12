import { Badge } from '@vritti/quantum-ui/Badge';
import { cn } from '@vritti/quantum-ui/cn';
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

// The site, purchasing org or organization a value comes from, coloured by which of the three it is
export const ScopeBadge: React.FC<{ scope: PurchasingDataScope; name: string; isSet: boolean }> = ({
  scope,
  name,
  isSet,
}) =>
  isSet ? (
    <Badge variant={SCOPE_BADGE_VARIANTS[scope]} title={PURCHASING_DATA_SCOPE_LABELS[scope]}>
      {name}
    </Badge>
  ) : (
    <span className="text-muted-foreground">—</span>
  );
