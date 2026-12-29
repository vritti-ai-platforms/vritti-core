import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { DeliveryAndInvoiceControls } from './purchase-controls';
import type { PurchaseFlowStep } from './purchases';
import type { Incoterm } from './supplier-po-enrollments';

// A supplier's buying terms in a purchasing organization, as the terms overview shows them
export interface SupplierPurchasingTerms extends DeliveryAndInvoiceControls {
  fromOwnSite: boolean;
  flowSteps: PurchaseFlowStep[];
  approvalEnabled: boolean;
  approverUserIds: string[];
  approverNames: string[];
  approvalThreshold: CurrencyValue;
  qualityCheckEnabled: boolean;
  priceTolerancePct: number;
  estimatedPriceTolerancePct: number | null;
  qtyTolerancePct: number;
  amountTolerance: CurrencyValue;
  minOrderValue: CurrencyValue | null;
  incoterms: Incoterm | null;
  incotermsPlace: string | null;
}
