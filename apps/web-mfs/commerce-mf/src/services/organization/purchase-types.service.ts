import axios from '@vritti/quantum-ui/axios';
import {
  type PurchaseFlowStep,
  type PurchaseType,
  type PurchaseTypeOption,
  PurchaseTypeValues,
} from '@/schemas/purchases';

interface PurchaseTypeSelectResponse {
  options: {
    value: PurchaseType;
    label: string;
    description: string;
    additionals: { steps: PurchaseFlowStep[]; available: boolean };
  }[];
}

// Reads a purchase types response into the types with their flow's steps
function toPurchaseTypeOptions(response: PurchaseTypeSelectResponse): PurchaseTypeOption[] {
  return response.options.map(({ additionals, ...option }) => ({
    ...option,
    steps: additionals.steps,
    available: additionals.available,
  }));
}

// Fetches every purchase type with its flow's steps, those not available yet included, so a supplier already set to one
// still reads
export function getPurchaseTypes(): Promise<PurchaseTypeOption[]> {
  return axios
    .get<PurchaseTypeSelectResponse>('commerce-api/select-api/purchase-types', {
      params: { values: Object.values(PurchaseTypeValues).join(',') },
    })
    .then((r) => toPurchaseTypeOptions(r.data));
}

// Fetches the purchase types a supplier may be set to: only a stock transfer for a site of ours, the available others
// for an outside supplier
export function getOfferedPurchaseTypes(internalSupplier: boolean): Promise<PurchaseTypeOption[]> {
  return axios
    .get<PurchaseTypeSelectResponse>('commerce-api/select-api/purchase-types', {
      params: internalSupplier ? { internalSupplier: true } : {},
    })
    .then((r) => toPurchaseTypeOptions(r.data));
}
