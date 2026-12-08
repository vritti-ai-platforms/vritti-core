import { UpdatePurchasingOrgSupplierSettingsDto } from '@commerce/purchasing-org-supplier-settings/dto/request/update-purchasing-org-supplier-settings.dto';
import { PurchasingOrgSupplierSettingsRowResponseDto } from '@commerce/purchasing-org-supplier-settings/dto/response/purchasing-org-supplier-settings-response.dto';
import { applyDecorators } from '@nestjs/common';
import { ApiBody, ApiOperation, ApiParam, ApiResponse } from '@nestjs/swagger';
import { SuccessResponseDto } from '@vritti/api-sdk/responses';

export function ApiUpdateOrgSupplierSettings() {
  return applyDecorators(
    ApiOperation({
      summary: "Set a purchasing organization's supplier rules",
      description:
        'Sets what the organization lets one of its purchasing organizations add to its records, document by document: supplier items from its quotations and from its sent purchase orders, and new MRPs from its quotations.',
    }),
    ApiParam({ name: 'purchasingOrganizationId', description: 'Purchasing organization ID' }),
    ApiBody({ type: UpdatePurchasingOrgSupplierSettingsDto }),
    ApiResponse({ status: 200, type: SuccessResponseDto }),
    ApiResponse({ status: 404, description: 'Purchasing organization not found.' }),
  );
}

export function ApiFindOrgSupplierSettings() {
  return applyDecorators(
    ApiOperation({
      summary: "List the purchasing organizations' supplier rules",
      description:
        "Returns every purchasing organization of the organization with what its quotations and purchase orders may add to the organization's records; one the organization set nothing for may add everything.",
    }),
    ApiResponse({ status: 200, type: [PurchasingOrgSupplierSettingsRowResponseDto] }),
  );
}
