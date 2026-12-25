import type { UseCreateVariantInventoryItem } from '../inventory-items/types';
import type {
  OfferingPermissions,
  UseAddOfferingProperty,
  UseAddOfferingVariantBomLine,
  UseAddOfferingVariantSuggestedComponent,
  UseBulkClearOfferingVariantsTaxClass,
  UseBulkDeleteOfferingVariants,
  UseBulkSetOfferingVariantsPropertyValues,
  UseBulkSetOfferingVariantsTaxClass,
  UseClearOfferingVariantFulfilment,
  UseClearOfferingVariantTaxClass,
  UseCreateOffering,
  UseCreateOfferingVariant,
  UseDeleteOffering,
  UseDeleteOfferingVariant,
  UseDeleteOfferingVariantBomLine,
  UseGenerateOfferingVariants,
  UseMarkOfferingsActive,
  UseMarkOfferingsInactive,
  UseMarkOfferingVariantsActive,
  UseMarkOfferingVariantsInactive,
  UseOfferingCounts,
  UseOfferingProperties,
  UseOfferingsTable,
  UseOfferingVariantBom,
  UseOfferingVariantCounts,
  UseOfferingVariantsTable,
  UsePreviewOfferingVariantCombinations,
  UseRemoveOfferingProperty,
  UseReorderOfferingVariantOptions,
  UseSetOfferingFulfilment,
  UseSetOfferingPropertyValues,
  UseSetOfferingPropertyVariant,
  UseSetOfferingStatus,
  UseSetOfferingTaxClass,
  UseSetOfferingVariantFulfilment,
  UseSetOfferingVariantPropertyValues,
  UseSetOfferingVariantTaxClass,
  UseSuspenseOffering,
  UseSuspenseOfferingVariant,
  UseUpdateOffering,
  UseUpdateOfferingVariant,
  UseUpdateOfferingVariantBomLine,
} from './types';

export interface OfferingsBinding {
  permissions: OfferingPermissions;
  listDescription: string;
  tableKey: readonly unknown[];
  tableSlug: string;
  variantsTableKey: (offeringId: string) => readonly unknown[];
  variantsTableSlug: (offeringId: string) => string;
  exportEndpoint: string;
  variantsExportEndpoint: (offeringId: string) => string;

  useOfferingsTable: UseOfferingsTable;
  useOffering: UseSuspenseOffering;
  useOfferingCounts: UseOfferingCounts;
  useCreateOffering: UseCreateOffering;
  useUpdateOffering: UseUpdateOffering;
  useDeleteOffering: UseDeleteOffering;
  useSetOfferingStatus: UseSetOfferingStatus;
  useMarkOfferingsActive: UseMarkOfferingsActive;
  useMarkOfferingsInactive: UseMarkOfferingsInactive;
  useSetOfferingTaxClass: UseSetOfferingTaxClass;
  useSetOfferingFulfilment: UseSetOfferingFulfilment;

  useOfferingProperties: UseOfferingProperties;
  useAddOfferingProperty: UseAddOfferingProperty;
  useSetOfferingPropertyValues: UseSetOfferingPropertyValues;
  useSetOfferingPropertyVariant: UseSetOfferingPropertyVariant;
  useReorderOfferingVariantOptions: UseReorderOfferingVariantOptions;
  useRemoveOfferingProperty: UseRemoveOfferingProperty;
  useSetOfferingVariantPropertyValues: UseSetOfferingVariantPropertyValues;
  useBulkSetOfferingVariantsPropertyValues: UseBulkSetOfferingVariantsPropertyValues;

  useOfferingVariantsTable: UseOfferingVariantsTable;
  useOfferingVariant: UseSuspenseOfferingVariant;
  useOfferingVariantCounts: UseOfferingVariantCounts;
  useCreateOfferingVariant: UseCreateOfferingVariant;
  useGenerateOfferingVariants: UseGenerateOfferingVariants;
  usePreviewOfferingVariantCombinations: UsePreviewOfferingVariantCombinations;
  useUpdateOfferingVariant: UseUpdateOfferingVariant;
  useMarkOfferingVariantsActive: UseMarkOfferingVariantsActive;
  useMarkOfferingVariantsInactive: UseMarkOfferingVariantsInactive;
  useBulkClearOfferingVariantsTaxClass: UseBulkClearOfferingVariantsTaxClass;
  useBulkSetOfferingVariantsTaxClass: UseBulkSetOfferingVariantsTaxClass;
  useDeleteOfferingVariant: UseDeleteOfferingVariant;
  useBulkDeleteOfferingVariants: UseBulkDeleteOfferingVariants;
  useSetOfferingVariantTaxClass: UseSetOfferingVariantTaxClass;
  useClearOfferingVariantTaxClass: UseClearOfferingVariantTaxClass;
  useSetOfferingVariantFulfilment: UseSetOfferingVariantFulfilment;
  useClearOfferingVariantFulfilment: UseClearOfferingVariantFulfilment;

  useOfferingVariantBom: UseOfferingVariantBom;
  useAddOfferingVariantBomLine: UseAddOfferingVariantBomLine;
  useUpdateOfferingVariantBomLine: UseUpdateOfferingVariantBomLine;
  useDeleteOfferingVariantBomLine: UseDeleteOfferingVariantBomLine;
  useAddOfferingVariantSuggestedComponent: UseAddOfferingVariantSuggestedComponent;
  useCreateOfferingVariantInventoryItem?: UseCreateVariantInventoryItem;
}
