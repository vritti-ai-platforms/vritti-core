// Sales organization customers permission codes — MUST match the cloud catalog's authored codes exactly.
export const SO_CUSTOMERS = {
  featureCode: 'customers',
  view: 'sales-org.customers.view',
  add: 'sales-org.customers.add',
  edit: 'sales-org.customers.edit',
  delete: 'sales-org.customers.delete',
  // Stops selling to a customer, or sells to it again
  block: 'sales-org.customers.block',
} as const;
