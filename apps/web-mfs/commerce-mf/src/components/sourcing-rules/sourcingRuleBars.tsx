import type { TimelineLegendItem, TimelineSegment } from '@vritti/quantum-ui/Timeline';
import { Ban, Star } from 'lucide-react';
import { type SourcingRuleSegment, SourcingRuleValues } from '@/schemas/sourcing-rules';

// How a supplier's place reads in a bar: #1 (the preferred supplier) solid with a star, #2 a step lighter, the rest soft;
// a blocked rule hatched
export function toTimelineSegments(segments: SourcingRuleSegment[]): TimelineSegment[] {
  return segments.map((segment) => {
    const id = `${segment.ruleId}:${segment.from ?? 'start'}`;
    if (segment.rule === SourcingRuleValues.BLOCKED || segment.position == null) {
      return {
        id,
        from: segment.from,
        to: segment.to,
        label: 'Blocked',
        tone: 'destructive',
        hatched: true,
        icon: <Ban />,
      };
    }
    const label = segment.position === 1 ? '#1 · preferred' : `#${segment.position}`;
    if (segment.position === 1) {
      return {
        id,
        from: segment.from,
        to: segment.to,
        label,
        shortLabel: '#1',
        tone: 'primary',
        icon: <Star className="fill-current" />,
      };
    }
    return {
      id,
      from: segment.from,
      to: segment.to,
      label,
      tone: segment.position === 2 ? 'primary-muted' : 'primary-soft',
    };
  });
}

export const SOURCING_RULE_LEGEND: TimelineLegendItem[] = [
  { label: '#1 · preferred', tone: 'primary' },
  { label: '#2', tone: 'primary-muted' },
  { label: '#3 and below', tone: 'primary-soft' },
  { label: 'Blocked', tone: 'destructive', hatched: true },
  { label: 'Not set', tone: 'gap' },
];

// The rule a drawn bar belongs to: its segment id starts with the rule's id
export function ruleIdOf(segmentId: string): string {
  return segmentId.slice(0, segmentId.indexOf(':'));
}
