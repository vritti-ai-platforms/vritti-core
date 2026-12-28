import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import { CurrencyCell } from '@vritti/quantum-ui/DataTable';
import type React from 'react';
import type { ContentPrice } from '@/schemas/batch-size';

interface UnitPriceTextProps {
  // What one unit of the goods costs; left out where only the price of their content is known
  unitPrice: CurrencyValue | null | undefined;
  contentPrice: ContentPrice | null | undefined;
}

// A unit price, with the price of the content it comes from under it: "₹30.40" over "₹800.00 per kg fat"
export const UnitPriceText: React.FC<UnitPriceTextProps> = ({ unitPrice, contentPrice }) => {
  if (!contentPrice) return <CurrencyCell value={unitPrice} />;
  return (
    <span className="flex flex-col">
      {unitPrice && <CurrencyCell value={unitPrice} />}
      <span className="text-xs text-muted-foreground">
        <CurrencyCell value={contentPrice.unitPrice} /> per {contentPrice.uomSymbol}
      </span>
    </span>
  );
};
