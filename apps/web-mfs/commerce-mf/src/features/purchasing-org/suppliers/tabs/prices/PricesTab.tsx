import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import type { CurrencyCode } from '@vritti/quantum-ui/currency';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { CalendarClock, Plus } from 'lucide-react';
import type React from 'react';
import { PricesTable } from '@/components/suppliers/PricesTable';
import { pricesBinding } from '../../binding';
import { AddPriceDialog } from '../../forms/AddPriceDialog';

interface PricesTabProps {
  supplierId: string;
  currencyCode: CurrencyCode;
  currencyCodes: CurrencyCode[];
}

// The purchasing organization's prices for every one of the supplier's items, narrowed to one by the item filter
export const PricesTab: React.FC<PricesTabProps> = ({ supplierId, currencyCode, currencyCodes }) => {
  const addDialog = useDialog();

  const addPrice = (
    <Button
      size="sm"
      permission={PO_SUPPLIERS.prices.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Price
    </Button>
  );

  return (
    <>
      <PricesTable prices={pricesBinding} supplierId={supplierId} currencyCodes={currencyCodes} addAction={addPrice} />
      <Dialog
        handle={addDialog}
        icon={CalendarClock}
        title="Add Price"
        description="A price of the purchasing organization: one every site of it pays, or one site's own, which it pays instead."
        className="max-w-3xl"
        content={(close) => (
          <AddPriceDialog
            supplierId={supplierId}
            currencyCode={currencyCode}
            currencyCodes={currencyCodes}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
