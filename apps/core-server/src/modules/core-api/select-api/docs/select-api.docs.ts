import { applyDecorators } from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';

export function ApiSelectApps() {
  return applyDecorators(
    ApiOperation({
      summary: 'App options',
      description: 'Active, unrevoked API credentials this organization owns. Revoked apps drop out of the picker.',
    }),
    ApiResponse({ status: 200, description: 'Select options.' }),
  );
}

export function ApiSelectDistributionChannels() {
  return applyDecorators(
    ApiOperation({
      summary: 'Distribution channel options',
      description:
        'In a sales organization workspace, the channels that sales organization sells through; in any other workspace, every channel of the organization.',
    }),
    ApiResponse({ status: 200, description: 'Select options.' }),
  );
}

export function ApiSelectSites() {
  return applyDecorators(
    ApiOperation({
      summary: 'Site options',
      description:
        "Mode workspace (the default): the session workspace's active sites — a purchasing organization's, else the legal entity's — ordered by sort order; `ids` keeps only the given sites, `notCarrying` keeps the legal entity's sites that do not carry an item yet, `ofOtherCompanyThan` keeps a purchasing organization's sites of another legal entity than that site's. Mode organization: every active site of the organization, in the organization workspace only; `notInternalSupplier=true` leaves out the sites that already are internal suppliers, `legalEntityId` keeps one legal entity's sites and `types` the sites of those types.",
    }),
    ApiResponse({ status: 200, description: 'Select options.' }),
    ApiResponse({ status: 400, description: 'Enrollment filters without a supplier or item, or conflicting ones.' }),
  );
}

export function ApiSelectLegalEntities() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select legal entities',
      description:
        "The organization's legal entities by name, with their code as description. Mode notEnrolledForSupplier leaves out those the supplierId is already enrolled in.",
    }),
    ApiResponse({ status: 200, description: 'Legal entity options.' }),
  );
}

export function ApiSelectPurchasingOrganizations() {
  return applyDecorators(
    ApiOperation({
      summary: 'Select purchasing organizations',
      description:
        "The purchasing organizations the session workspace reads — a site's, those serving a legal entity's sites, else every one of the organization — by name, with their code as description. Mode notEnrolledForSupplier leaves out those the supplierId is already enrolled in.",
    }),
    ApiResponse({ status: 200, description: 'Purchasing organization options.' }),
  );
}
