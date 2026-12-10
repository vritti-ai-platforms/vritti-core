import type { CurrencyValue } from '@vritti/quantum-ui/currency';
import type { PurchaseType } from './purchases';
import type { Incoterm } from './supplier-po-enrollments';

// A supplier's buying terms in a purchasing organization, as the terms overview shows them
export interface SupplierPurchasingTerms {
  purchaseType: PurchaseType;
  approvalEnabled: boolean;
  approverUserIds: string[];
  approverNames: string[];
  approvalThreshold: CurrencyValue;
  qualityCheckEnabled: boolean;
  quarantineLocationId: string | null;
  quarantineLocationName: string | null;
  priceTolerancePct: number;
  estimatedPriceTolerancePct: number | null;
  qtyTolerancePct: number;
  amountTolerance: CurrencyValue;
  confirmationRequired: boolean;
  minOrderValue: CurrencyValue | null;
  incoterms: Incoterm | null;
  incotermsPlace: string | null;
}
