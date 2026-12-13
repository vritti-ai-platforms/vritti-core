'use client';

import type { Money } from '@vritti/vap-sdk';
import { Banknote, ShieldCheck } from 'lucide-react';
import type { FC } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { useFormat } from '../../lib/format-context.js';
import { gatewayName } from '../../lib/gateways.js';
import { methodsOf } from '../../lib/plugins.js';
import { COD_CHOICE, type PaymentFormData } from '../../schemas/checkout.js';
import { GatewayLogo } from './GatewayLogo.js';
import { type TileOption, TileRadio } from './TileRadio.js';

export interface CodChoice {
  offered: boolean;
  unavailableReason: string | null;
  total: Money | null;
}

interface GatewayFieldProps {
  gateways: string[];
  // Cash on delivery beside the gateways, when every store of the checkout takes it
  cod?: CodChoice | null;
  // Each gateway's catalog logo, by code
  logos: Record<string, string | null>;
  disabled?: boolean;
}

// The payment form's `gatewayCode`: a tile per gateway, each its logo
export const GatewayField: FC<GatewayFieldProps> = ({ gateways, cod, logos, disabled }) => {
  const { control, setValue } = useFormContext<PaymentFormData>();
  const { formatMoney } = useFormat();
  // One gateway is no choice: say who processes the payment instead of offering a single tile to pick
  if (gateways.length === 1 && !cod) {
    const [code] = gateways;
    return (
      <div className="min-w-0">
        <div className="mb-2 font-medium text-foreground text-sm">Payment gateway</div>
        <div className="flex items-center gap-4 rounded-xl border border-border bg-card px-4 py-3">
          <GatewayLogo code={code} logoUrl={logos[code] ?? null} />
          {/* The logo names the gateway; the line says what it does, with the name for a screen reader */}
          <span className="flex min-w-0 flex-1 items-center gap-1.5 text-muted-foreground text-sm">
            <ShieldCheck className="size-4 shrink-0 text-success" aria-hidden />
            <span>
              <span className="sr-only">{gatewayName(code)} </span>
              Processes this payment securely.
            </span>
          </span>
        </div>
      </div>
    );
  }
  const options: TileOption[] = gateways.map((code) => ({
    value: code,
    ariaLabel: gatewayName(code),
    className: 'h-[72px] items-center justify-center p-3',
    content: (
      <span className="flex w-full items-center justify-center">
        <GatewayLogo code={code} logoUrl={logos[code] ?? null} />
      </span>
    ),
  }));
  if (cod) {
    options.push({
      value: COD_CHOICE,
      className: 'col-span-full',
      disabled: !cod.offered,
      content: (
        <span className="flex w-full items-center gap-3 pr-5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
            <Banknote className="size-5 text-foreground" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-foreground">Cash on Delivery</span>
            <span className="block text-muted-foreground text-sm">
              {cod.offered
                ? `Pay ${formatMoney(cod.total)} in cash when it arrives`
                : (cod.unavailableReason ?? 'Cash on Delivery is not available for this order.')}
            </span>
          </span>
        </span>
      ),
    });
  }
  return (
    <Controller
      control={control}
      name="gatewayCode"
      render={({ field, fieldState }) => (
        <TileRadio
          name={field.name}
          label={cod ? 'Pay with' : 'Payment gateway'}
          value={field.value}
          onChange={(code) => {
            field.onChange(code);
            // Another gateway takes other methods: start it on its first
            setValue('paymentMethod', methodsOf(code)[0] ?? '');
          }}
          disabled={disabled}
          error={fieldState.error?.message}
          className="grid-cols-2"
          options={options}
        />
      )}
    />
  );
};
