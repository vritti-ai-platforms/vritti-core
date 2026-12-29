import type { SupplierPoEnrollment } from '@/schemas/supplier-po-enrollments';
import type { SupplierPurchasingTerms } from '@/schemas/supplier-terms';

// How purchases from the supplier run, as a purchasing organization's terms set it; quarantine is each site's
export function purchasingTermsOf(terms: SupplierPoEnrollment): SupplierPurchasingTerms {
  return {
    fromOwnSite: terms.supplyingSiteId !== null,
    flowSteps: terms.flowSteps,
    approvalEnabled: terms.approvalEnabled,
    approverUserIds: terms.approverUserIds,
    approverNames: terms.approverNames,
    approvalThreshold: terms.approvalThreshold,
    qualityCheckEnabled: terms.qualityCheckEnabled,
    priceTolerancePct: terms.priceTolerancePct,
    estimatedPriceTolerancePct: terms.estimatedPriceTolerancePct,
    qtyTolerancePct: terms.qtyTolerancePct,
    amountTolerance: terms.amountTolerance,
    minOrderValue: terms.minOrderValue,
    invoiceMatching: terms.invoiceMatching,
    underDeliveryTolerancePct: terms.underDeliveryTolerancePct,
    overDeliveryTolerancePct: terms.overDeliveryTolerancePct,
    unlimitedOverDelivery: terms.unlimitedOverDelivery,
    incoterms: terms.incoterms,
    incotermsPlace: terms.incotermsPlace,
  };
}
