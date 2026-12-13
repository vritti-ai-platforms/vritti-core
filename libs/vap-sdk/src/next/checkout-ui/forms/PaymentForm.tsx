'use client';

import { zodResolver } from '@vritti/quantum-ui/zod';
import { type FC, type ReactNode, useEffect } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { methodsOf } from '../lib/plugins.js';
import { COD_CHOICE, type PaymentFormData, paymentSchema } from '../schemas/checkout.js';
import { type CodChoice, GatewayField } from './fields/GatewayField.js';
import { MethodField } from './fields/MethodField.js';

// The form's id, so a submit button outside it (the mobile pay bar) can submit it
export const PAYMENT_FORM_ID = 'vap-payment-form';

interface PaymentFormProps {
  gateways: string[];
  // Cash on delivery beside the gateways, when every store of the checkout takes it
  cod?: CodChoice | null;
  // Told the chosen gateway code, or COD_CHOICE, whenever it changes
  onChoiceChange?: (choice: string) => void;
  // Each gateway's catalog logo, by code
  gatewayLogos: Record<string, string | null>;
  defaultValues: PaymentFormData;
  disabled?: boolean;
  onPay: (data: PaymentFormData) => void;
  // The actions under the fields (desktop); the mobile pay bar submits by PAYMENT_FORM_ID
  actions?: ReactNode;
}

// How to pay: the gateway, then the method its page opens on, or cash on delivery. Submitting it is Pay or Place order
export const PaymentForm: FC<PaymentFormProps> = ({
  gateways,
  cod,
  onChoiceChange,
  gatewayLogos,
  defaultValues,
  disabled,
  onPay,
  actions,
}) => {
  const form = useForm<PaymentFormData>({ resolver: zodResolver(paymentSchema), defaultValues });
  const choice = useWatch({ control: form.control, name: 'gatewayCode' });
  const codUnavailable = !cod?.offered;
  const [firstGateway] = gateways;

  // Moves the choice to the first gateway once cash on delivery stops being offered, e.g. after an address change
  useEffect(() => {
    if (choice !== COD_CHOICE || !codUnavailable || !firstGateway) return;
    form.setValue('gatewayCode', firstGateway);
    form.setValue('paymentMethod', methodsOf(firstGateway)[0] ?? '');
  }, [choice, codUnavailable, firstGateway, form]);

  // Tells the page which choice the buttons outside the form act on
  useEffect(() => {
    onChoiceChange?.(choice);
  }, [choice, onChoiceChange]);

  return (
    <FormProvider {...form}>
      <form id={PAYMENT_FORM_ID} onSubmit={form.handleSubmit(onPay)} className="flex flex-col gap-7">
        <GatewayField gateways={gateways} cod={cod} logos={gatewayLogos} disabled={disabled} />
        <MethodField disabled={disabled} />
        {actions}
      </form>
    </FormProvider>
  );
};
