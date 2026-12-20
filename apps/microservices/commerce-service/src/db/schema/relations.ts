import { defineRelations } from '@vritti/api-sdk/drizzle-orm';
import * as schema from './index';

export const relations = defineRelations(schema, (r) => ({
  categories: {
    defaultTaxClass: r.one.taxClasses({
      from: r.categories.defaultTaxClassId,
      to: r.taxClasses.id,
    }),
    inventoryItems: r.many.inventoryItems(),
  },
  offerings: {
    taxClass: r.one.taxClasses({
      from: r.offerings.taxClassId,
      to: r.taxClasses.id,
    }),
    dimensions: r.many.offeringDimensions(),
    attributes: r.many.offeringAttributes(),
    variants: r.many.offeringVariants(),
    orderItems: r.many.orderItems(),
  },
  offeringDimensions: {
    offering: r.one.offerings({
      from: r.offeringDimensions.offeringId,
      to: r.offerings.id,
    }),
    values: r.many.offeringDimensionValues(),
  },
  offeringDimensionValues: {
    dimension: r.one.offeringDimensions({
      from: r.offeringDimensionValues.dimensionId,
      to: r.offeringDimensions.id,
    }),
  },
  offeringAttributes: {
    offering: r.one.offerings({
      from: r.offeringAttributes.offeringId,
      to: r.offerings.id,
    }),
    values: r.many.offeringAttributeValues(),
  },
  offeringAttributeValues: {
    attribute: r.one.offeringAttributes({
      from: r.offeringAttributeValues.attributeId,
      to: r.offeringAttributes.id,
    }),
  },
  offeringVariants: {
    offering: r.one.offerings({
      from: r.offeringVariants.offeringId,
      to: r.offerings.id,
    }),
    salesUom: r.one.uom({
      from: r.offeringVariants.salesUomId,
      to: r.uom.id,
    }),
    dimensionValues: r.many.offeringVariantValues(),
    attributeValues: r.many.offeringVariantAttributeValues(),
    bom: r.many.offeringBom(),
    orderItems: r.many.orderItems(),
  },
  offeringVariantValues: {
    variant: r.one.offeringVariants({
      from: r.offeringVariantValues.variantId,
      to: r.offeringVariants.id,
    }),
    dimension: r.one.offeringDimensions({
      from: r.offeringVariantValues.dimensionId,
      to: r.offeringDimensions.id,
    }),
    value: r.one.offeringDimensionValues({
      from: r.offeringVariantValues.valueId,
      to: r.offeringDimensionValues.id,
    }),
  },
  offeringVariantAttributeValues: {
    variant: r.one.offeringVariants({
      from: r.offeringVariantAttributeValues.variantId,
      to: r.offeringVariants.id,
    }),
    attribute: r.one.offeringAttributes({
      from: r.offeringVariantAttributeValues.attributeId,
      to: r.offeringAttributes.id,
    }),
    value: r.one.offeringAttributeValues({
      from: r.offeringVariantAttributeValues.valueId,
      to: r.offeringAttributeValues.id,
    }),
  },
  offeringBom: {
    variant: r.one.offeringVariants({
      from: r.offeringBom.variantId,
      to: r.offeringVariants.id,
    }),
    inventoryItem: r.one.inventoryItems({
      from: r.offeringBom.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    uom: r.one.uom({
      from: r.offeringBom.uomId,
      to: r.uom.id,
    }),
  },
  taxGroups: {
    rates: r.many.taxGroupRates(),
    classGroups: r.many.taxClassGroups(),
  },
  taxGroupRates: {
    taxGroup: r.one.taxGroups({
      from: r.taxGroupRates.taxGroupId,
      to: r.taxGroups.id,
    }),
    taxComponent: r.one.taxComponents({
      from: r.taxGroupRates.taxComponentId,
      to: r.taxComponents.id,
    }),
    jurisdiction: r.one.taxJurisdictions({
      from: r.taxGroupRates.jurisdictionId,
      to: r.taxJurisdictions.id,
    }),
  },
  taxClassGroups: {
    taxClass: r.one.taxClasses({
      from: r.taxClassGroups.taxClassId,
      to: r.taxClasses.id,
    }),
    taxGroup: r.one.taxGroups({
      from: r.taxClassGroups.taxGroupId,
      to: r.taxGroups.id,
    }),
  },
  uomDimensions: {
    uom: r.many.uom(),
  },
  uom: {
    dimension: r.one.uomDimensions({
      from: r.uom.dimensionId,
      to: r.uomDimensions.id,
    }),
    inventoryItems: r.many.inventoryItems(),
    supplierItems: r.many.supplierItems(),
    goodsReceiptItems: r.many.goodsReceiptItems(),
    purchaseOrderItems: r.many.purchaseOrderItems(),
    stockAdjustmentLines: r.many.stockAdjustmentLines(),
    inventoryItemUomConversions: r.many.inventoryItemUomConversions(),
  },
  inventoryItems: {
    category: r.one.categories({
      from: r.inventoryItems.categoryId,
      to: r.categories.id,
    }),
    uom: r.one.uom({
      from: r.inventoryItems.uomId,
      to: r.uom.id,
    }),
    taxClass: r.one.taxClasses({
      from: r.inventoryItems.taxClassId,
      to: r.taxClasses.id,
    }),
    supplierItems: r.many.supplierItems(),
    inventoryItemUomConversions: r.many.inventoryItemUomConversions(),
    purchaseOrderItems: r.many.purchaseOrderItems(),
    goodsReceiptItems: r.many.goodsReceiptItems(),
    inventoryItemQuants: r.many.inventoryItemQuants(),
    inventoryItemSerials: r.many.inventoryItemSerials(),
    inventoryItemLots: r.many.inventoryItemLots(),
    inventoryItemLedger: r.many.inventoryItemLedger(),
    stockAdjustments: r.many.stockAdjustments(),
    inventoryItemLocations: r.many.inventoryItemLocations(),
    inventoryItemSites: r.many.inventoryItemSites(),
    inventoryItemMrps: r.many.inventoryItemMrps(),
  },
  locations: {
    inventoryItemQuants: r.many.inventoryItemQuants(),
    inventoryItemLocations: r.many.inventoryItemLocations(),
    stockAdjustmentLines: r.many.stockAdjustmentLines(),
    goodsReceiptLines: r.many.goodsReceiptLines(),
    posTerminals: r.many.posTerminals(),
  },
  posTerminals: {
    location: r.one.locations({
      from: r.posTerminals.locationId,
      to: r.locations.id,
    }),
  },
  inventoryItemQuants: {
    inventoryItem: r.one.inventoryItems({
      from: r.inventoryItemQuants.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    location: r.one.locations({
      from: r.inventoryItemQuants.locationId,
      to: r.locations.id,
    }),
    lot: r.one.inventoryItemLots({
      from: r.inventoryItemQuants.lotId,
      to: r.inventoryItemLots.id,
    }),
    supplier: r.one.suppliers({
      from: r.inventoryItemQuants.supplierId,
      to: r.suppliers.id,
    }),
    inventoryItemSerials: r.many.inventoryItemSerials(),
    inventoryItemQuantCosts: r.many.inventoryItemQuantCosts(),
  },
  inventoryItemLots: {
    inventoryItem: r.one.inventoryItems({
      from: r.inventoryItemLots.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    inventoryItemQuants: r.many.inventoryItemQuants(),
  },
  inventoryStockLevels: {},
  inventoryItemLedger: {
    inventoryItem: r.one.inventoryItems({
      from: r.inventoryItemLedger.inventoryItemId,
      to: r.inventoryItems.id,
    }),
  },
  suppliers: {
    party: r.one.parties({
      from: r.suppliers.partyId,
      to: r.parties.id,
    }),
    supplierItems: r.many.supplierItems(),
    purchaseOrders: r.many.purchaseOrders(),
    goodsReceipts: r.many.goodsReceipts(),
    inventoryItemQuants: r.many.inventoryItemQuants(),
  },
  parties: {
    taxRegistrations: r.many.partyTaxRegistrations(),
    licenses: r.many.partyLicenses(),
    bankAccounts: r.many.partyBankAccounts(),
    communications: r.many.partyCommunications(),
  },
  partyLicenses: {
    party: r.one.parties({
      from: r.partyLicenses.partyId,
      to: r.parties.id,
    }),
  },
  partyBankAccounts: {
    party: r.one.parties({
      from: r.partyBankAccounts.partyId,
      to: r.parties.id,
    }),
  },
  partyCommunications: {
    party: r.one.parties({
      from: r.partyCommunications.partyId,
      to: r.parties.id,
    }),
    apps: r.many.partyCommunicationApps(),
  },
  partyCommunicationApps: {
    communication: r.one.partyCommunications({
      from: r.partyCommunicationApps.communicationId,
      to: r.partyCommunications.id,
    }),
  },
  partySocialProfiles: {
    party: r.one.parties({
      from: r.partySocialProfiles.partyId,
      to: r.parties.id,
    }),
  },
  partyFunctions: {
    party: r.one.parties({
      from: r.partyFunctions.partyId,
      to: r.parties.id,
    }),
    address: r.one.partyAddresses({
      from: r.partyFunctions.partyAddressId,
      to: r.partyAddresses.id,
    }),
    relationship: r.one.partyRelationships({
      from: r.partyFunctions.partyRelationshipId,
      to: r.partyRelationships.id,
    }),
  },
  partyRelationships: {
    parentParty: r.one.parties({
      from: r.partyRelationships.parentPartyId,
      to: r.parties.id,
    }),
    childParty: r.one.parties({
      from: r.partyRelationships.childPartyId,
      to: r.parties.id,
    }),
  },
  partyTaxRegistrations: {
    party: r.one.parties({
      from: r.partyTaxRegistrations.partyId,
      to: r.parties.id,
    }),
    jurisdiction: r.one.taxJurisdictions({
      from: r.partyTaxRegistrations.jurisdictionId,
      to: r.taxJurisdictions.id,
    }),
  },
  supplierItems: {
    supplier: r.one.suppliers({
      from: r.supplierItems.supplierId,
      to: r.suppliers.id,
    }),
    inventoryItem: r.one.inventoryItems({
      from: r.supplierItems.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    uom: r.one.uom({
      from: r.supplierItems.uomId,
      to: r.uom.id,
    }),
    prices: r.many.supplierItemPrices(),
    purchasingData: r.many.supplierItemPurchasingData(),
  },
  supplierItemPrices: {
    supplierItem: r.one.supplierItems({
      from: r.supplierItemPrices.supplierItemId,
      to: r.supplierItems.id,
    }),
  },
  inventoryItemSourcingRules: {
    supplier: r.one.suppliers({
      from: r.inventoryItemSourcingRules.supplierId,
      to: r.suppliers.id,
    }),
    inventoryItem: r.one.inventoryItems({
      from: r.inventoryItemSourcingRules.inventoryItemId,
      to: r.inventoryItems.id,
    }),
  },
  supplierItemPurchasingData: {
    supplierItem: r.one.supplierItems({
      from: r.supplierItemPurchasingData.supplierItemId,
      to: r.supplierItems.id,
    }),
  },
  purchaseOrders: {
    supplier: r.one.suppliers({
      from: r.purchaseOrders.supplierId,
      to: r.suppliers.id,
    }),
    purchaseOrderItems: r.many.purchaseOrderItems(),
  },
  purchaseOrderItems: {
    purchaseOrder: r.one.purchaseOrders({
      from: r.purchaseOrderItems.purchaseOrderId,
      to: r.purchaseOrders.id,
    }),
    inventoryItem: r.one.inventoryItems({
      from: r.purchaseOrderItems.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    uom: r.one.uom({
      from: r.purchaseOrderItems.uomId,
      to: r.uom.id,
    }),
  },
  inboundDeliveries: {
    supplier: r.one.suppliers({
      from: r.inboundDeliveries.supplierId,
      to: r.suppliers.id,
    }),
    lines: r.many.inboundDeliveryLines(),
    goodsReceipts: r.many.goodsReceipts(),
  },
  inboundDeliveryLines: {
    inboundDelivery: r.one.inboundDeliveries({
      from: r.inboundDeliveryLines.inboundDeliveryId,
      to: r.inboundDeliveries.id,
    }),
    purchaseOrderItem: r.one.purchaseOrderItems({
      from: r.inboundDeliveryLines.purchaseOrderItemId,
      to: r.purchaseOrderItems.id,
    }),
  },
  goodsReceipts: {
    supplier: r.one.suppliers({
      from: r.goodsReceipts.supplierId,
      to: r.suppliers.id,
    }),
    inboundDelivery: r.one.inboundDeliveries({
      from: r.goodsReceipts.inboundDeliveryId,
      to: r.inboundDeliveries.id,
    }),
    goodsReceiptItems: r.many.goodsReceiptItems(),
  },
  goodsReceiptItems: {
    goodsReceipt: r.one.goodsReceipts({
      from: r.goodsReceiptItems.goodsReceiptId,
      to: r.goodsReceipts.id,
    }),
    inventoryItem: r.one.inventoryItems({
      from: r.goodsReceiptItems.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    uom: r.one.uom({
      from: r.goodsReceiptItems.uomId,
      to: r.uom.id,
    }),
    goodsReceiptLots: r.many.goodsReceiptLots(),
    goodsReceiptLines: r.many.goodsReceiptLines(),
  },
  goodsReceiptLots: {
    goodsReceiptItem: r.one.goodsReceiptItems({
      from: r.goodsReceiptLots.goodsReceiptItemId,
      to: r.goodsReceiptItems.id,
    }),
    resolvedLot: r.one.inventoryItemLots({
      from: r.goodsReceiptLots.resolvedLotId,
      to: r.inventoryItemLots.id,
    }),
    goodsReceiptLines: r.many.goodsReceiptLines(),
  },
  goodsReceiptLines: {
    goodsReceiptItem: r.one.goodsReceiptItems({
      from: r.goodsReceiptLines.goodsReceiptItemId,
      to: r.goodsReceiptItems.id,
    }),
    goodsReceiptLot: r.one.goodsReceiptLots({
      from: r.goodsReceiptLines.goodsReceiptLotId,
      to: r.goodsReceiptLots.id,
    }),
    location: r.one.locations({
      from: r.goodsReceiptLines.locationId,
      to: r.locations.id,
    }),
    resolvedQuant: r.one.inventoryItemQuants({
      from: r.goodsReceiptLines.resolvedQuantId,
      to: r.inventoryItemQuants.id,
    }),
    goodsReceiptLineItems: r.many.goodsReceiptLineItems(),
  },
  goodsReceiptLineItems: {
    goodsReceiptLine: r.one.goodsReceiptLines({
      from: r.goodsReceiptLineItems.goodsReceiptLineId,
      to: r.goodsReceiptLines.id,
    }),
  },
  stockAdjustments: {
    inventoryItem: r.one.inventoryItems({
      from: r.stockAdjustments.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    stockAdjustmentLots: r.many.stockAdjustmentLots(),
    stockAdjustmentLines: r.many.stockAdjustmentLines(),
  },
  stockAdjustmentLots: {
    stockAdjustment: r.one.stockAdjustments({
      from: r.stockAdjustmentLots.stockAdjustmentId,
      to: r.stockAdjustments.id,
    }),
    resolvedLot: r.one.inventoryItemLots({
      from: r.stockAdjustmentLots.resolvedLotId,
      to: r.inventoryItemLots.id,
    }),
    stockAdjustmentLines: r.many.stockAdjustmentLines(),
  },
  stockAdjustmentLines: {
    stockAdjustment: r.one.stockAdjustments({
      from: r.stockAdjustmentLines.stockAdjustmentId,
      to: r.stockAdjustments.id,
    }),
    stockAdjustmentLot: r.one.stockAdjustmentLots({
      from: r.stockAdjustmentLines.stockAdjustmentLotId,
      to: r.stockAdjustmentLots.id,
    }),
    quant: r.one.inventoryItemQuants({
      from: r.stockAdjustmentLines.quantId,
      to: r.inventoryItemQuants.id,
    }),
    location: r.one.locations({
      from: r.stockAdjustmentLines.locationId,
      to: r.locations.id,
    }),
    resolvedQuant: r.one.inventoryItemQuants({
      from: r.stockAdjustmentLines.resolvedQuantId,
      to: r.inventoryItemQuants.id,
    }),
    uom: r.one.uom({
      from: r.stockAdjustmentLines.uomId,
      to: r.uom.id,
    }),
    stockAdjustmentLineItems: r.many.stockAdjustmentLineItems(),
  },
  stockAdjustmentLineItems: {
    stockAdjustmentLine: r.one.stockAdjustmentLines({
      from: r.stockAdjustmentLineItems.stockAdjustmentLineId,
      to: r.stockAdjustmentLines.id,
    }),
  },
  inventoryItemSerials: {
    inventoryItemQuant: r.one.inventoryItemQuants({
      from: r.inventoryItemSerials.inventoryItemQuantId,
      to: r.inventoryItemQuants.id,
    }),
    inventoryItem: r.one.inventoryItems({
      from: r.inventoryItemSerials.inventoryItemId,
      to: r.inventoryItems.id,
    }),
  },
  orders: {
    customer: r.one.customers({
      from: r.orders.customerId,
      to: r.customers.id,
    }),
    checkout: r.one.checkouts({
      from: r.orders.checkoutId,
      to: r.checkouts.id,
    }),
    orderItems: r.many.orderItems(),
  },
  deliveryPackages: {
    delivery: r.one.outboundDeliveries({
      from: r.deliveryPackages.outboundDeliveryId,
      to: r.outboundDeliveries.id,
    }),
    packagingType: r.one.packagingTypes({
      from: r.deliveryPackages.packagingTypeId,
      to: r.packagingTypes.id,
    }),
    shippingLocation: r.one.locations({
      from: r.deliveryPackages.shippingLocationId,
      to: r.locations.id,
    }),
    materials: r.many.deliveryPackageMaterials(),
    items: r.many.deliveryPackageItems(),
  },
  deliveryPackageMaterials: {
    package: r.one.deliveryPackages({
      from: r.deliveryPackageMaterials.deliveryPackageId,
      to: r.deliveryPackages.id,
    }),
    inventoryItem: r.one.inventoryItems({
      from: r.deliveryPackageMaterials.inventoryItemId,
      to: r.inventoryItems.id,
    }),
  },
  deliveryPackageItems: {
    package: r.one.deliveryPackages({
      from: r.deliveryPackageItems.deliveryPackageId,
      to: r.deliveryPackages.id,
    }),
    deliveryItem: r.one.outboundDeliveryItems({
      from: r.deliveryPackageItems.outboundDeliveryItemId,
      to: r.outboundDeliveryItems.id,
    }),
    allocation: r.one.deliveryAllocations({
      from: r.deliveryPackageItems.deliveryAllocationId,
      to: r.deliveryAllocations.id,
    }),
  },
  outboundDeliveries: {
    items: r.many.outboundDeliveryItems(),
    packages: r.many.deliveryPackages(),
  },
  outboundDeliveryItems: {
    delivery: r.one.outboundDeliveries({
      from: r.outboundDeliveryItems.outboundDeliveryId,
      to: r.outboundDeliveries.id,
    }),
  },
  checkouts: {
    party: r.one.parties({
      from: r.checkouts.partyId,
      to: r.parties.id,
    }),
    lines: r.many.checkoutLines(),
    orders: r.many.orders(),
  },
  checkoutLines: {
    checkout: r.one.checkouts({
      from: r.checkoutLines.checkoutId,
      to: r.checkouts.id,
    }),
    offering: r.one.offerings({
      from: r.checkoutLines.offeringId,
      to: r.offerings.id,
    }),
    offeringVariant: r.one.offeringVariants({
      from: r.checkoutLines.offeringVariantId,
      to: r.offeringVariants.id,
    }),
  },
  customers: {
    orders: r.many.orders(),
  },
  orderItems: {
    order: r.one.orders({
      from: r.orderItems.orderId,
      to: r.orders.id,
    }),
    offering: r.one.offerings({
      from: r.orderItems.offeringId,
      to: r.offerings.id,
    }),
    offeringVariant: r.one.offeringVariants({
      from: r.orderItems.offeringVariantId,
      to: r.offeringVariants.id,
    }),
  },
  inventoryItemLocations: {
    inventoryItem: r.one.inventoryItems({
      from: r.inventoryItemLocations.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    location: r.one.locations({
      from: r.inventoryItemLocations.locationId,
      to: r.locations.id,
    }),
  },
  inventoryItemSites: {
    inventoryItem: r.one.inventoryItems({
      from: r.inventoryItemSites.inventoryItemId,
      to: r.inventoryItems.id,
    }),
  },
  inventoryItemMrps: {
    inventoryItem: r.one.inventoryItems({
      from: r.inventoryItemMrps.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    sourceLot: r.one.inventoryItemLots({
      from: r.inventoryItemMrps.sourceLotId,
      to: r.inventoryItemLots.id,
    }),
  },
  costCategories: {
    inventoryItemCosts: r.many.inventoryItemCosts(),
  },
  inventoryItemCosts: {
    category: r.one.costCategories({
      from: r.inventoryItemCosts.categoryId,
      to: r.costCategories.id,
    }),
    inventoryItemQuantCosts: r.many.inventoryItemQuantCosts(),
  },
  inventoryItemQuantCosts: {
    quant: r.one.inventoryItemQuants({
      from: r.inventoryItemQuantCosts.quantId,
      to: r.inventoryItemQuants.id,
    }),
    cost: r.one.inventoryItemCosts({
      from: r.inventoryItemQuantCosts.costId,
      to: r.inventoryItemCosts.id,
    }),
  },
  inventoryItemUomConversions: {
    inventoryItem: r.one.inventoryItems({
      from: r.inventoryItemUomConversions.inventoryItemId,
      to: r.inventoryItems.id,
    }),
    uom: r.one.uom({
      from: r.inventoryItemUomConversions.uomId,
      to: r.uom.id,
    }),
  },
  dimensionTemplates: {
    values: r.many.dimensionTemplateValues(),
  },
  dimensionTemplateValues: {
    template: r.one.dimensionTemplates({
      from: r.dimensionTemplateValues.templateId,
      to: r.dimensionTemplates.id,
    }),
  },
  packagingTypes: {
    items: r.many.packagingTypeItems(),
  },
  packagingTypeItems: {
    packagingType: r.one.packagingTypes({
      from: r.packagingTypeItems.packagingTypeId,
      to: r.packagingTypes.id,
    }),
    inventoryItem: r.one.inventoryItems({
      from: r.packagingTypeItems.inventoryItemId,
      to: r.inventoryItems.id,
    }),
  },
}));
