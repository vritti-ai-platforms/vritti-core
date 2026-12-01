import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import { type CommandOptions, useSupplierCommand } from '@/hooks/purchasing-org/suppliers/command';
import { Tables } from '@/hooks/shared/invalidation';
import type {
  AddSupplierQuotationItemVars,
  CreatedSupplierQuotation,
  SupplierQuotationPayload,
  UpdateSupplierQuotationItemVars,
} from '@/schemas/supplier-quotations';
import {
  addSupplierQuotationItem,
  createSupplierQuotation,
  deleteSupplierQuotation,
  postSupplierQuotation,
  removeSupplierQuotationItem,
  removeSupplierQuotationPosting,
  updateSupplierQuotation,
  updateSupplierQuotationItem,
} from '@/services/purchasing-org/supplier-quotations.service';

// Records a draft quotation of the purchasing organization
export function useCreateSupplierQuotation(
  supplierId: string,
  options?: CommandOptions<CreateResponse<CreatedSupplierQuotation>, SupplierQuotationPayload>,
) {
  return useSupplierCommand(
    (data) => createSupplierQuotation({ supplierId, data }),
    [Tables.supplierQuotations],
    options,
  );
}

// Updates a quotation's header
export function useUpdateSupplierQuotation(
  supplierId: string,
  quotationId: string,
  options?: CommandOptions<SuccessResponse, Partial<SupplierQuotationPayload>>,
) {
  return useSupplierCommand(
    (data) => updateSupplierQuotation({ supplierId, quotationId, data }),
    [Tables.supplierQuotations],
    options,
  );
}

// Deletes a quotation with every posting and the prices they wrote
export function useDeleteSupplierQuotation(supplierId: string, options?: CommandOptions<SuccessResponse, string>) {
  return useSupplierCommand(
    (quotationId) => deleteSupplierQuotation({ supplierId, quotationId }),
    [
      Tables.supplierQuotations,
      Tables.supplierQuotationItems,
      Tables.supplierQuotationSites,
      Tables.supplierItemPrices,
    ],
    options,
  );
}

// Adds a line to a draft quotation; a new MRP joins the item's MRPs
export function useAddSupplierQuotationItem(
  supplierId: string,
  quotationId: string,
  options?: CommandOptions<SuccessResponse, AddSupplierQuotationItemVars>,
) {
  return useSupplierCommand(
    (data) => addSupplierQuotationItem({ supplierId, quotationId, data }),
    [Tables.supplierQuotationItems, Tables.inventoryItemMrps],
    options,
  );
}

// Updates a line of a draft quotation
export function useUpdateSupplierQuotationItem(
  supplierId: string,
  quotationId: string,
  options?: CommandOptions<SuccessResponse, UpdateSupplierQuotationItemVars>,
) {
  return useSupplierCommand(
    ({ itemId, data }) => updateSupplierQuotationItem({ supplierId, quotationId, itemId, data }),
    [Tables.supplierQuotationItems, Tables.inventoryItemMrps],
    options,
  );
}

// Removes a line from a draft quotation
export function useRemoveSupplierQuotationItem(
  supplierId: string,
  quotationId: string,
  options?: CommandOptions<SuccessResponse, string>,
) {
  return useSupplierCommand(
    (itemId) => removeSupplierQuotationItem({ supplierId, quotationId, itemId }),
    [Tables.supplierQuotationItems],
    options,
  );
}

// Posts a quotation as the purchasing organization's prices (no sites), or as overrides at the given sites
export function usePostSupplierQuotation(
  supplierId: string,
  quotationId: string,
  options?: CommandOptions<SuccessResponse, void>,
) {
  return useSupplierCommand(
    () => postSupplierQuotation({ supplierId, quotationId }),
    [Tables.supplierQuotations, Tables.supplierItems, Tables.supplierSiteItems, Tables.supplierItemPrices],
    options,
  );
}

// Removes a posting — the purchasing organization's (null) or one site's — restoring the prices it replaced
export function useRemoveSupplierQuotationPosting(
  supplierId: string,
  quotationId: string,
  options?: CommandOptions<SuccessResponse, void>,
) {
  return useSupplierCommand(
    () => removeSupplierQuotationPosting({ supplierId, quotationId }),
    [Tables.supplierQuotations, Tables.supplierItemPrices],
    options,
  );
}
