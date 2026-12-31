// The feature's catalog code, the same in every scope it serves; links resolve its path from the catalog by it
export const SUPPLIERS_FEATURE = 'suppliers';

export const LE_SUPPLIERS = {
  featureCode: SUPPLIERS_FEATURE,
  // The supplier's data at the legal entity: invoice terms without a PO, pay-to account, payment method
  view: 'le.suppliers.view',
  add: 'le.suppliers.add',
  edit: 'le.suppliers.edit',
  delete: 'le.suppliers.delete',
  toggle: 'le.suppliers.toggle',
  // Holds payments to the supplier
  paymentBlock: 'le.suppliers.payment-block',
  // Stops posting the supplier's invoices and payments in the legal entity
  postingBlock: 'le.suppliers.posting-block',
} as const;

export const ORG_SUPPLIERS = {
  featureCode: SUPPLIERS_FEATURE,
  view: 'org.suppliers.view',
  add: 'org.suppliers.add',
  edit: 'org.suppliers.edit',
  delete: 'org.suppliers.delete',
  toggle: 'org.suppliers.toggle',
  // Stops buying from the supplier in every purchasing organization
  purchasingBlock: 'org.suppliers.purchasing-block',
  // Stops posting the supplier's invoices and payments in every legal entity
  postingBlock: 'org.suppliers.posting-block',
  // What the supplier sells, kept once for the organization
  items: {
    view: 'org.suppliers.items.view',
    add: 'org.suppliers.items.add',
    edit: 'org.suppliers.items.edit',
    delete: 'org.suppliers.items.delete',
  },
  // The purchasing organizations the supplier is bought from in, with its buying terms
  purchasingOrgs: {
    view: 'org.suppliers.purchasing-orgs.view',
    add: 'org.suppliers.purchasing-orgs.add',
    edit: 'org.suppliers.purchasing-orgs.edit',
    toggle: 'org.suppliers.purchasing-orgs.toggle',
    purchasingBlock: 'org.suppliers.purchasing-orgs.purchasing-block',
  },
  // What the organization lets each purchasing org do with its supplier records
  purchasingOrgRules: {
    view: 'org.suppliers.purchasing-org-rules.view',
    edit: 'org.suppliers.purchasing-org-rules.edit',
  },
  // The legal entities the supplier is invoiced and paid in
  legalEntities: {
    view: 'org.suppliers.legal-entities.view',
    add: 'org.suppliers.legal-entities.add',
    edit: 'org.suppliers.legal-entities.edit',
    toggle: 'org.suppliers.legal-entities.toggle',
    postingBlock: 'org.suppliers.legal-entities.posting-block',
    paymentBlock: 'org.suppliers.legal-entities.payment-block',
  },
} as const;

export const PO_SUPPLIERS = {
  featureCode: SUPPLIERS_FEATURE,
  view: 'purchasing-org.suppliers.view',
  // Enrolls a supplier in the purchasing organization with its buying terms
  add: 'purchasing-org.suppliers.add',
  edit: 'purchasing-org.suppliers.edit',
  delete: 'purchasing-org.suppliers.delete',
  toggle: 'purchasing-org.suppliers.toggle',
  // Stops buying from the supplier in this purchasing organization
  purchasingBlock: 'purchasing-org.suppliers.purchasing-block',
  // The supplier's items as bought in this purchasing organization: their lead time and minimum order, for every site or
  // one site
  items: {
    view: 'purchasing-org.suppliers.items.view',
    edit: 'purchasing-org.suppliers.items.edit',
    delete: 'purchasing-org.suppliers.items.delete',
  },
  prices: {
    view: 'purchasing-org.suppliers.prices.view',
    add: 'purchasing-org.suppliers.prices.add',
    edit: 'purchasing-org.suppliers.prices.edit',
    delete: 'purchasing-org.suppliers.prices.delete',
    // Change or delete a price that has already taken effect; without them only its end date changes
    editInForce: 'purchasing-org.suppliers.prices.edit-in-force',
    deleteInForce: 'purchasing-org.suppliers.prices.delete-in-force',
  },
  // The freight and customs agreed with the supplier, copied onto the purchase orders made to it
  deliveryCosts: {
    view: 'purchasing-org.suppliers.delivery-costs.view',
    add: 'purchasing-org.suppliers.delivery-costs.add',
    edit: 'purchasing-org.suppliers.delivery-costs.edit',
    delete: 'purchasing-org.suppliers.delivery-costs.delete',
  },
  // The sourcing rules: which supplier items each site of the purchasing organization buys from, preferred or blocked
  // The sites' sourcing rules naming the supplier, read-only here: each site maintains its own
  sourcingRules: {
    view: 'purchasing-org.suppliers.sourcing-rules.view',
  },
  // The supplier's quotations to the purchasing organization; they are written in the Quotations feature
  quotations: {
    view: 'purchasing-org.suppliers.quotations.view',
  },
} as const;
