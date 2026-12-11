import { Badge, type BadgeProps } from '@vritti/quantum-ui/Badge';
import { Ban, Check, Lock, Star } from 'lucide-react';
import type React from 'react';
import { SourceValidityCell } from '@/components/suppliers/SourceValidityCell';
import {
  SOURCING_RULE_KIND_LABELS,
  SOURCING_RULE_VALIDITY_LABELS,
  type SourcingRuleKind,
  type SourcingRuleValidity,
} from '@/schemas/sourcing-rules';

const RULE_BADGES: Record<SourcingRuleKind, { variant: BadgeProps['variant']; icon: React.ElementType }> = {
  PREFERRED: { variant: 'success', icon: Star },
  ALLOWED: { variant: 'outline', icon: Check },
  BLOCKED: { variant: 'destructive', icon: Ban },
};

const VALIDITY_BADGES: Record<SourcingRuleValidity, BadgeProps['variant']> = {
  IN_FORCE: 'success',
  SCHEDULED: 'info',
  ENDED: 'secondary',
};

interface SourcingRuleBadgeProps {
  rule: SourcingRuleKind;
  // Notes that the site requires a sourcing rule for the item
  needsRule?: boolean;
}

// What a sourcing rule lets the site do: buy from the supplier first, buy from it, or never
export const SourcingRuleBadge: React.FC<SourcingRuleBadgeProps> = ({ rule, needsRule = false }) => {
  const badge = RULE_BADGES[rule];
  const Icon = badge.icon;
  return (
    <div className="flex flex-col items-center gap-1">
      <Badge variant={badge.variant}>
        <Icon className="size-3" />
        {SOURCING_RULE_KIND_LABELS[rule]}
      </Badge>
      {needsRule && (
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <Lock className="size-3" />
          Needs a rule
        </span>
      )}
    </div>
  );
};

interface SourcingRuleValidityCellProps {
  validFrom: string | null;
  validTo: string | null;
  validity: SourcingRuleValidity;
}

// When a sourcing rule is valid, and whether it is in force, scheduled or ended on the day the table reads
export const SourcingRuleValidityCell: React.FC<SourcingRuleValidityCellProps> = ({ validFrom, validTo, validity }) => (
  <div className="flex flex-col items-center gap-1">
    <SourceValidityCell validFrom={validFrom} validTo={validTo} />
    <Badge variant={VALIDITY_BADGES[validity]}>{SOURCING_RULE_VALIDITY_LABELS[validity]}</Badge>
  </div>
);
