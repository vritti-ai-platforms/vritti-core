import { cn } from '@vritti/quantum-ui/cn';
import { Typography } from '@vritti/quantum-ui/Typography';
import type React from 'react';

interface OrderBracketProps {
  // Where on the track the stock on hand ends and where it lands with everything coming, in percent
  from: number;
  to: number;
  // What is coming ("+3 strip on PO", "+1 strip on purchase", "+2 strip this purchase") and where the stock lands — left out
  // where it can only be what is coming
  coming: string[];
  lands?: string;
}

// Past this share of the track the text runs back from the bar's end instead of out from the bracket's start
const RIGHT_ALIGN_FROM = 35;

// A bracket under what is coming, summing it and saying where the stock lands
export const OrderBracket: React.FC<OrderBracketProps> = ({ from, to, coming, lands }) => {
  const fromRight = from > RIGHT_ALIGN_FROM;
  return (
    <div className="relative mt-1 h-5">
      <span
        className="absolute top-0 h-1.5 rounded-b-sm border-x-2 border-b-2 border-group-blue/70"
        style={{ left: `${from}%`, width: `${Math.max(to - from, 0.5)}%` }}
      />
      <span
        className={cn('absolute top-2 overflow-hidden', fromRight && 'right-0 text-right')}
        style={fromRight ? { maxWidth: '100%' } : { left: `${from}%`, maxWidth: `${100 - from}%` }}
        title={[...coming, lands && `→ ${lands}`].filter(Boolean).join(' ')}
      >
        <Typography
          variant="caption"
          className="block truncate font-mono text-2xs leading-3.5 whitespace-nowrap text-group-blue"
        >
          {coming.join(' ')}
          {lands && (
            <>
              <span className="mx-1 text-muted-foreground">→</span>
              <span className="font-semibold text-foreground">{lands}</span>
            </>
          )}
        </Typography>
      </span>
    </div>
  );
};
