import { cn } from '@vritti/quantum-ui/cn';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import type React from 'react';

interface PackagingSizeTextProps {
  length: number;
  width: number;
  height: number;
  className?: string;
}

export const PackagingSizeText: React.FC<PackagingSizeTextProps> = ({ length, width, height, className }) => {
  const fmt = useFormatters();
  return (
    <span className={cn('font-mono whitespace-nowrap', className)}>
      {fmt.number(length).primary} × {fmt.number(width).primary} × {fmt.number(height).primary} cm
    </span>
  );
};
