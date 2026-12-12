-- Supplier codes saved before the API checked their format (spaces, capitals) become lowercase-kebab, so the check
-- constraint that follows validates
UPDATE commerce.suppliers
SET code = trim(both '-' from regexp_replace(lower(code), '[^a-z0-9-]+', '-', 'g'))
WHERE code !~ '^[a-z0-9][a-z0-9-]*$';
