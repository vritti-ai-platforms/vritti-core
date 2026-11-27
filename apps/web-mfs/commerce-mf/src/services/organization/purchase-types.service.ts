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

// Fetches every purchase type with its flow's steps, those not available yet included, so a supplier already set to one
// still reads
export function getPurchaseTypes(): Promise<PurchaseTypeOption[]> {
  return axios
    .get<PurchaseTypeSelectResponse>('commerce-api/select-api/purchase-types', {
      params: { values: Object.values(PurchaseTypeValues).join(',') },
    })
    .then((r) =>
      r.data.options.map(({ additionals, ...option }) => ({
        ...option,
        steps: additionals.steps,
        available: additionals.available,
      })),
    );
}
