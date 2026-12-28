import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import { DISPLAY_MEASURE_UNITS, fromBaseMeasure, type Measure, MeasureValues } from '@/schemas/measures';

interface MeasureTextProps {
  value: number | null;
  measure: Measure;
}

// Renders a g / ml / mm value in kg / L / cm; blank renders as a dash
export const MeasureText: React.FC<MeasureTextProps> = ({ value, measure }) => {
  const fmt = useFormatters();
  if (value == null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="font-mono whitespace-nowrap">
      {fmt.number(fromBaseMeasure(value, measure)).primary} {DISPLAY_MEASURE_UNITS[measure].symbol}
    </span>
  );
};

interface DimensionsTextProps {
  length: number | null;
  width: number | null;
  height: number | null;
}

// Renders L × W × H from mm in cm; all three blank renders as a dash
export const DimensionsText: React.FC<DimensionsTextProps> = ({ length, width, height }) => {
  const fmt = useFormatters();
  if (length == null && width == null && height == null) return <span className="text-muted-foreground">—</span>;
  const side = (value: number | null) =>
    value == null ? '—' : fmt.number(fromBaseMeasure(value, MeasureValues.LENGTH)).primary;
  return (
    <span className="font-mono whitespace-nowrap">
      {side(length)} × {side(width)} × {side(height)} {DISPLAY_MEASURE_UNITS[MeasureValues.LENGTH].symbol}
    </span>
  );
};
