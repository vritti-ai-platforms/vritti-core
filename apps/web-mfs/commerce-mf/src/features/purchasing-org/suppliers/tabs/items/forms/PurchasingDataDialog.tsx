import { Button } from '@vritti/quantum-ui/Button';
import { DialogActions } from '@vritti/quantum-ui/Dialog';
import { Form, FormSection } from '@vritti/quantum-ui/Form';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { TextField } from '@vritti/quantum-ui/TextField';
import { zodResolver } from '@vritti/quantum-ui/zod';
import type React from 'react';
import { useForm } from 'react-hook-form';
import { useSetSupplierItem } from '@/hooks/purchasing-org/suppliers';
import {
  type PurchasingDataScope,
  PurchasingDataScopeValues,
  type SupplierItemPurchasingDataFormData,
  type SupplierItemPurchasingDataRow,
  supplierItemPurchasingDataSchema,
} from '@/schemas/suppliers';

interface PurchasingDataDialogProps {
  supplierId: string;
  entry: SupplierItemPurchasingDataRow;
  // Edits the purchasing org's values for every site instead of the row's site
  everySite?: boolean;
  onSuccess: () => void;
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

// The lead time and minimum order the purchasing organization buys a supplier item on at the row's site, or at every
// site: the values set there, and what an empty field falls back to
export const PurchasingDataDialog: React.FC<PurchasingDataDialogProps> = ({
  supplierId,
  entry,
  everySite = false,
  onSuccess,
  onCancel,
}) => {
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
  const form = useForm<SupplierItemPurchasingDataFormData>({
    resolver: zodResolver(supplierItemPurchasingDataSchema),
    defaultValues: {
      leadTimeDays: leadTime.own ?? undefined,
      minOrderQuantity: minOrder.own ?? undefined,
    },
  });
  const setMutation = useSetSupplierItem(supplierId, entry.supplierItemId, { onSuccess });

  return (
    <Form
      form={form}
      mutation={setMutation}
      onCancel={onCancel}
      transformSubmit={(values) => ({
        siteId: everySite ? null : entry.siteId,
        leadTimeDays: values.leadTimeDays ?? null,
        minOrderQuantity: values.minOrderQuantity ?? null,
      })}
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
          placeholder={minOrder.fallback?.value == null ? 'e.g. 10' : String(minOrder.fallback.value)}
          description={
            !minOrder.fallback
              ? "Empty uses the organization's default"
              : minOrder.fallback.value === null
                ? 'Empty means no minimum'
                : `Empty uses ${minOrder.fallback.value} ${entry.uomSymbol} from ${minOrder.fallback.scopeName}`
          }
        />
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
};
