// The catalog documents, as codegen generates them from catalog.graphql. Each is its own export of the generated
// module, so a bundle keeps only the documents it sends.
export {
  CatalogListingByCodeDocument as CATALOG_LISTING_QUERY_BY_CODE,
  CatalogListingsByCodesDocument as CATALOG_LISTINGS_BY_CODES_QUERY,
  CatalogListingsDocument as CATALOG_LISTINGS_QUERY,
  ListingFieldsFragmentDoc as LISTING_FIELDS_FRAGMENT,
} from '../gql/graphql.js';
