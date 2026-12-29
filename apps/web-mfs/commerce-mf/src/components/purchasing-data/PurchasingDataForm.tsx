import type { UseMutationResult } from '@tanstack/react-query';
import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { TextField } from '@vritti/quantum-ui/TextField';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type { AxiosError } from 'axios';
import { useForm, useWatch } from 'react-hook-form';
import { deliveryLimitFields } from '@/components/suppliers/deliveryLimitFields';
import {
  buildSupplierItemPurchasingDataSchema,
  type PurchasingDataDelivery,
  type PurchasingDataScope,
  PurchasingDataScopeValues,
  type SupplierItemPurchasingDataFormData,
  type SupplierItemPurchasingDataRow,
} from '@/schemas/suppliers';

// The values a purchasing data form saves; null follows the level below
export interface PurchasingDataValues extends PurchasingDataDelivery {
  leadTimeDays: number | null;
  minOrderQuantity: number | null;
  orderMultiple: number | null;
}

interface PurchasingDataFormProps<TPayload> {
  entry: SupplierItemPurchasingDataRow;
  // Edits the purchasing org's values for every site instead of the row's site
  everySite?: boolean;
  mutation: UseMutationResult<SuccessResponse, AxiosError, TPayload, unknown>;
  // What the mutation is sent for the values
  toPayload: (values: PurchasingDataValues) => TPayload;
  onCancel: () => void;
}

interface FieldTerms {
  own: number | null;
  // What an empty field falls back to, when the row knows it
  fallback: { value: number | null; scopeName: string } | null;
}

// One value at the dialog's level: at the site, the site's own and what it falls back to; at every site, the purchasing
// org's own, falling back to the organization default (known to the row only while the purchasing org sets none)
function termsAt(
  everySite: boolean,
  inForce: { value: number | null; scope: PurchasingDataScope },
  fallback: { value: number | null; scope: PurchasingDataScope; scopeName: string },
): FieldTerms {
  const { SITE, PURCHASING_ORG, ORG } = PurchasingDataScopeValues;
  if (!everySite) {
    return {
      own: inForce.scope === SITE ? inForce.value : null,
      fallback: { value: fallback.value, scopeName: fallback.scopeName },
    };
  }
  return {
    own: fallback.scope === PURCHASING_ORG ? fallback.value : null,
    fallback: fallback.scope === ORG ? { value: fallback.value, scopeName: fallback.scopeName } : null,
  };
}

const TERMS_FALLBACK = "Empty follows the supplier's buying terms";

// What an empty delivery limit follows: the values for every site, else the supplier's buying terms
function deliveryLimitsFallback(everySite: PurchasingDataDelivery | null): { under: string; over: string } {
  if (everySite === null) return { under: TERMS_FALLBACK, over: TERMS_FALLBACK };
  const { underDeliveryTolerancePct, overDeliveryTolerancePct, unlimitedOverDelivery } = everySite;
  return {
    under:
      underDeliveryTolerancePct === null
        ? TERMS_FALLBACK
        : `Empty uses ${underDeliveryTolerancePct}% set for every site`,
    over: unlimitedOverDelivery
      ? 'Empty accepts any extra quantity, as set for every site'
      : overDeliveryTolerancePct === null
        ? TERMS_FALLBACK
        : `Empty uses ${overDeliveryTolerancePct}% set for every site`,
  };
}

// A supplier item's lead time, minimum order, order multiple and delivery limits at the row's site, or the purchasing org's at every site: the values set
// there, and what an empty field falls back to
export function PurchasingDataForm<TPayload>({
  entry,
  everySite = false,
  mutation,
  toPayload,
  onCancel,
}: PurchasingDataFormProps<TPayload>) {
  const leadTime = termsAt(
    everySite,
    { value: entry.leadTimeDays, scope: entry.leadTimeScope },
    {
      value: entry.fallbackLeadTimeDays,
      scope: entry.fallbackLeadTimeScope,
      scopeName: entry.fallbackLeadTimeScopeName,
    },
  );
  const minOrder = termsAt(
    everySite,
    { value: entry.minOrderQuantity, scope: entry.minOrderScope },
    {
      value: entry.fallbackMinOrderQuantity,
      scope: entry.fallbackMinOrderScope,
      scopeName: entry.fallbackMinOrderScopeName,
    },
  );
  // The organization keeps no default for it, so an empty one at every site means any quantity
  const orderMultiple = termsAt(
    everySite,
    { value: entry.orderMultiple, scope: entry.orderMultipleScope },
    {
      value: entry.fallbackOrderMultiple,
      scope: entry.fallbackOrderMultipleScope,
      scopeName: entry.fallbackOrderMultipleScopeName,
    },
  );
  // At every site they are the purchasing org's own; at a site, its own over those
  const delivery = everySite ? entry.fallbackDelivery : entry.ownDelivery;
  const deliveryFallback = everySite ? null : entry.fallbackDelivery;
  const form = useForm<SupplierItemPurchasingDataFormData>({
    resolver: zodResolver(buildSupplierItemPurchasingDataSchema({ decimals: entry.uomDecimals })),
    defaultValues: {
      leadTimeDays: leadTime.own ?? undefined,
      minOrderQuantity: minOrder.own ?? undefined,
      orderMultiple: orderMultiple.own ?? undefined,
      underDeliveryTolerancePct: delivery?.underDeliveryTolerancePct,
      overDeliveryTolerancePct: delivery?.overDeliveryTolerancePct,
      unlimitedOverDelivery: delivery ? delivery.unlimitedOverDelivery : false,
    },
  });
  const unlimitedOverDelivery = useWatch({ control: form.control, name: 'unlimitedOverDelivery' });

  return (
    <Form
      form={form}
      mutation={mutation}
      onCancel={onCancel}
      transformSubmit={(values) =>
        toPayload({
          leadTimeDays: values.leadTimeDays ?? null,
          minOrderQuantity: values.minOrderQuantity ?? null,
          orderMultiple: values.orderMultiple ?? null,
          underDeliveryTolerancePct: values.underDeliveryTolerancePct ?? null,
          overDeliveryTolerancePct: values.unlimitedOverDelivery ? null : (values.overDeliveryTolerancePct ?? null),
          unlimitedOverDelivery: values.unlimitedOverDelivery,
        })
      }
    >
      <FormSection title={everySite ? 'At Every Site' : 'At This Site'}>
        <TextField
          name="leadTimeDays"
          label="Lead Time (days)"
          type="number"
          integer
          min={0}
          max={365}
          placeholder={leadTime.fallback?.value == null ? 'e.g. 5' : String(leadTime.fallback.value)}
          description={
            !leadTime.fallback
              ? "Empty uses the organization's default"
              : leadTime.fallback.value === null
                ? 'Empty leaves it unknown'
                : `Empty uses ${pluralize('day', leadTime.fallback.value, true)} from ${leadTime.fallback.scopeName}`
          }
        />
        <TextField
          name="minOrderQuantity"
          label={`Minimum Order (${entry.uomSymbol})`}
          type="number"
          positive
          decimals={entry.uomDecimals}
          placeholder={minOrder.fallback?.value == null ? 'e.g. 10' : String(minOrder.fallback.value)}
          description={
            !minOrder.fallback
              ? "Empty uses the organization's default"
              : minOrder.fallback.value === null
                ? 'Empty means no minimum'
                : `Empty uses ${minOrder.fallback.value} ${entry.uomSymbol} from ${minOrder.fallback.scopeName}`
          }
        />
        <TextField
          name="orderMultiple"
          label={`Order in Multiples of (${entry.uomSymbol})`}
          type="number"
          positive
          decimals={entry.uomDecimals}
          placeholder={orderMultiple.fallback?.value == null ? 'e.g. 5' : String(orderMultiple.fallback.value)}
          description={
            orderMultiple.fallback?.value == null
              ? 'Empty means any quantity'
              : `Empty uses ${orderMultiple.fallback.value} ${entry.uomSymbol} from ${orderMultiple.fallback.scopeName}`
          }
        />
      </FormSection>
      <FormSection title="Delivery">
        {deliveryLimitFields({
          unlimited: unlimitedOverDelivery,
          emptyMeans: deliveryLimitsFallback(deliveryFallback),
        })}
      </FormSection>
      <DialogActions>
        <Button type="button" variant="outline" data-cancel>
          Cancel
        </Button>
        <Button type="submit" loadingText="Saving...">
          Save
        </Button>
      </DialogActions>
    </Form>
  );
}
