import type { UseMutationOptions, UseMutationResult } from '@tanstack/react-query';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import type {
  AddBomLineData,
  AddOfferingPropertyData,
  BulkSetVariantsPropertyValuesData,
  CreateOfferingData,
  CreateVariantData,
  DeleteBomLineData,
  GenerateVariantsData,
  OfferingCounts,
  OfferingData,
  OfferingPropertyData,
  OfferingsTableResponse,
  OfferingVariantCounts,
  OfferingVariantData,
  OfferingVariantsTableResponse,
  PreviewCombinationsData,
  RemoveOfferingPropertyData,
  ReorderOfferingVariantOptionsData,
  SetOfferingFulfilmentData,
  SetOfferingPropertyValuesData,
  SetOfferingPropertyVariantData,
  SetOfferingTaxClassData,
  SetVariantFulfilmentData,
  SetVariantPropertyValuesData,
  SetVariantTaxClassData,
  UpdateBomLineData,
  UpdateOfferingFormData,
  UpdateVariantData,
  VariantBomData,
  VariantCombinationsData,
} from '@/schemas/offerings';

export interface OfferingPermissions {
  featureCode: string;
  view: string;
  add: string;
  edit: string;
  delete: string;
  toggle: string;
  setTaxClass: string;
  export: string;
  properties: { view: string; add: string; edit: string; delete: string };
  variants: {
    view: string;
    add: string;
    edit: string;
    delete: string;
    toggle: string;
    generate: string;
    setTaxClass: string;
    setProperties: string;
    export: string;
    bom: {
      view: string;
      add: string;
      edit: string;
      delete: string;
      addFromSuggestion: string;
      createInventoryItem?: string;
    };
  };
}

type MutationHook<TData, TVars> = (
  options?: Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>,
) => UseMutationResult<TData, AxiosError, TVars>;

export type UseOfferingVariantsTable = (offeringId: string) => {
  data: OfferingVariantsTableResponse | undefined;
  isLoading: boolean;
};
export type UseOfferingsTable = () => { data: OfferingsTableResponse | undefined; isLoading: boolean };

export type UseSuspenseOffering = (id: string) => { data: OfferingData };
export type UseOfferingCounts = (id: string) => { data: OfferingCounts | undefined; isLoading: boolean };
export type UseSuspenseOfferingVariant = (variantId: string) => { data: OfferingVariantData };
export type UseOfferingVariantCounts = (variantId: string) => {
  data: OfferingVariantCounts | undefined;
  isLoading: boolean;
};
export type UseOfferingVariantBom = (variantId: string) => {
  data: VariantBomData | undefined;
  isLoading: boolean;
};

export type UseCreateOffering = MutationHook<CreateResponse<OfferingData>, CreateOfferingData>;
export type UseUpdateOffering = MutationHook<SuccessResponse, { id: string; data: UpdateOfferingFormData }>;

export type UseCreateOfferingVariant = MutationHook<CreateResponse<OfferingVariantData>, CreateVariantData>;
export type UsePreviewOfferingVariantCombinations = MutationHook<VariantCombinationsData, PreviewCombinationsData>;
export type UseGenerateOfferingVariants = MutationHook<SuccessResponse, GenerateVariantsData>;
export type UseUpdateOfferingVariant = MutationHook<SuccessResponse, { id: string; data: UpdateVariantData }>;
export type UseSetOfferingTaxClass = MutationHook<SuccessResponse, SetOfferingTaxClassData>;
export type UseSetOfferingStatus = MutationHook<SuccessResponse, { id: string; isActive: boolean }>;
export type UseMarkOfferingsActive = MutationHook<SuccessResponse, { ids: string[] }>;
export type UseMarkOfferingsInactive = MutationHook<SuccessResponse, { ids: string[] }>;
export type UseMarkOfferingVariantsActive = MutationHook<SuccessResponse, { offeringId: string; ids: string[] }>;
export type UseMarkOfferingVariantsInactive = MutationHook<SuccessResponse, { offeringId: string; ids: string[] }>;
export type UseBulkClearOfferingVariantsTaxClass = MutationHook<SuccessResponse, { offeringId: string; ids: string[] }>;
export type UseBulkSetOfferingVariantsTaxClass = MutationHook<
  SuccessResponse,
  { offeringId: string; ids: string[]; taxClassId: string }
>;
export type UseSetOfferingFulfilment = MutationHook<SuccessResponse, SetOfferingFulfilmentData>;
export type UseSetOfferingVariantFulfilment = MutationHook<SuccessResponse, SetVariantFulfilmentData>;
export type UseClearOfferingVariantFulfilment = MutationHook<SuccessResponse, string>;
export type UseSetOfferingVariantTaxClass = MutationHook<SuccessResponse, SetVariantTaxClassData>;
export type UseClearOfferingVariantTaxClass = MutationHook<SuccessResponse, string>;
export type UseAddOfferingVariantBomLine = MutationHook<SuccessResponse, AddBomLineData>;
export type UseUpdateOfferingVariantBomLine = MutationHook<SuccessResponse, UpdateBomLineData>;
export type UseDeleteOfferingVariantBomLine = MutationHook<SuccessResponse, DeleteBomLineData>;
export type UseAddOfferingVariantSuggestedComponent = MutationHook<SuccessResponse, string>;
export type UseDeleteOfferingVariant = MutationHook<SuccessResponse, string>;
export type UseBulkDeleteOfferingVariants = MutationHook<SuccessResponse, { offeringId: string; ids: string[] }>;
export type UseDeleteOffering = MutationHook<SuccessResponse, string>;

export type UseOfferingProperties = (offeringId: string) => {
  data: OfferingPropertyData[] | undefined;
  isLoading: boolean;
};
export type UseAddOfferingProperty = MutationHook<CreateResponse<{ id: string }>, AddOfferingPropertyData>;
export type UseSetOfferingPropertyValues = MutationHook<SuccessResponse, SetOfferingPropertyValuesData>;
export type UseSetOfferingPropertyVariant = MutationHook<SuccessResponse, SetOfferingPropertyVariantData>;
export type UseReorderOfferingVariantOptions = MutationHook<SuccessResponse, ReorderOfferingVariantOptionsData>;
export type UseRemoveOfferingProperty = MutationHook<SuccessResponse, RemoveOfferingPropertyData>;
export type UseSetOfferingVariantPropertyValues = MutationHook<SuccessResponse, SetVariantPropertyValuesData>;
export type UseBulkSetOfferingVariantsPropertyValues = MutationHook<SuccessResponse, BulkSetVariantsPropertyValuesData>;
