import type { SupplierPoEnrollment } from '@/schemas/supplier-po-enrollments';
import type { SupplierPurchasingTerms } from '@/schemas/supplier-terms';

// How purchases from the supplier run, as a purchasing organization's terms set it; quarantine is each site's
export function purchasingTermsOf(terms: SupplierPoEnrollment): SupplierPurchasingTerms {
  return {
    purchaseType: terms.purchaseType,
    approvalEnabled: terms.approvalEnabled,
    approverUserIds: terms.approverUserIds,
    approverNames: terms.approverNames,
    approvalThreshold: terms.approvalThreshold,
    qualityCheckEnabled: terms.qualityCheckEnabled,
    quarantineLocationId: null,
    quarantineLocationName: null,
    priceTolerancePct: terms.priceTolerancePct,
    estimatedPriceTolerancePct: terms.estimatedPriceTolerancePct,
    qtyTolerancePct: terms.qtyTolerancePct,
    amountTolerance: terms.amountTolerance,
    confirmationRequired: terms.confirmationRequired,
    minOrderValue: terms.minOrderValue,
    incoterms: terms.incoterms,
    incotermsPlace: terms.incotermsPlace,
  };
}
