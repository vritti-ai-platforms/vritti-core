// Pricing permission codes — MUST match the cloud catalog's authored codes exactly.
export const ORG_PRICING = {
  featureCode: 'pricing',
  view: 'org.pricing.view',
  schemes: {
    view: 'org.pricing.schemes.view',
    add: 'org.pricing.schemes.add',
    edit: 'org.pricing.schemes.edit',
    delete: 'org.pricing.schemes.delete',
    toggle: 'org.pricing.schemes.toggle',
  },
  elements: {
    view: 'org.pricing.elements.view',
    add: 'org.pricing.elements.add',
    edit: 'org.pricing.elements.edit',
    delete: 'org.pricing.elements.delete',
    toggle: 'org.pricing.elements.toggle',
  },
  searchSequences: {
    view: 'org.pricing.search-sequences.view',
    add: 'org.pricing.search-sequences.add',
    edit: 'org.pricing.search-sequences.edit',
    delete: 'org.pricing.search-sequences.delete',
  },
  exclusionGroups: {
    view: 'org.pricing.exclusion-groups.view',
    add: 'org.pricing.exclusion-groups.add',
    edit: 'org.pricing.exclusion-groups.edit',
    delete: 'org.pricing.exclusion-groups.delete',
  },
  priceLists: {
    view: 'org.pricing.price-lists.view',
    add: 'org.pricing.price-lists.add',
    edit: 'org.pricing.price-lists.edit',
    delete: 'org.pricing.price-lists.delete',
    toggle: 'org.pricing.price-lists.toggle',
  },
} as const;
