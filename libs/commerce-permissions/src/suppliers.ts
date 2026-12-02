export const LE_SUPPLIERS = {
  featureCode: 'suppliers',
  // The supplier's data at the legal entity: invoice terms without a PO, pay-to account, payment method
  view: 'le.suppliers.view',
  add: 'le.suppliers.add',
  edit: 'le.suppliers.edit',
  delete: 'le.suppliers.delete',
  // Holds payments to the supplier
  paymentBlock: 'le.suppliers.payment-block',
  // Stops posting the supplier's invoices and payments in the legal entity
  postingBlock: 'le.suppliers.posting-block',
} as const;

export const ORG_SUPPLIERS = {
  featureCode: 'suppliers',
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
  poEnrollments: {
    add: 'org.suppliers.po-enrollments.add',
    edit: 'org.suppliers.po-enrollments.edit',
    toggle: 'org.suppliers.po-enrollments.toggle',
    purchasingBlock: 'org.suppliers.po-enrollments.purchasing-block',
  },
  leEnrollments: {
    add: 'org.suppliers.le-enrollments.add',
    edit: 'org.suppliers.le-enrollments.edit',
    toggle: 'org.suppliers.le-enrollments.toggle',
    postingBlock: 'org.suppliers.le-enrollments.posting-block',
    paymentBlock: 'org.suppliers.le-enrollments.payment-block',
  },
} as const;

export const PO_SUPPLIERS = {
  featureCode: 'suppliers',
  view: 'purchasing-org.suppliers.view',
  // Enrolls a supplier in the purchasing organization with its buying terms
  add: 'purchasing-org.suppliers.add',
  edit: 'purchasing-org.suppliers.edit',
  delete: 'purchasing-org.suppliers.delete',
  // Stops buying from the supplier in this purchasing organization
  purchasingBlock: 'purchasing-org.suppliers.purchasing-block',
  // The supplier's items as bought in this purchasing organization: its own lead time and minimum order
  items: {
    view: 'purchasing-org.suppliers.items.view',
    edit: 'purchasing-org.suppliers.items.edit',
  },
  prices: {
    view: 'purchasing-org.suppliers.prices.view',
    add: 'purchasing-org.suppliers.prices.add',
    edit: 'purchasing-org.suppliers.prices.edit',
    delete: 'purchasing-org.suppliers.prices.delete',
  },
  // The source list: which supplier items each site of the purchasing organization buys from, preferred or blocked
  siteItems: {
    view: 'purchasing-org.suppliers.site-items.view',
    add: 'purchasing-org.suppliers.site-items.add',
    edit: 'purchasing-org.suppliers.site-items.edit',
    delete: 'purchasing-org.suppliers.site-items.delete',
  },
  // Quotations of the purchasing organization; posting writes its prices
  quotations: {
    view: 'purchasing-org.suppliers.quotations.view',
    add: 'purchasing-org.suppliers.quotations.add',
    edit: 'purchasing-org.suppliers.quotations.edit',
    delete: 'purchasing-org.suppliers.quotations.delete',
    post: 'purchasing-org.suppliers.quotations.post',
  },
} as const;
