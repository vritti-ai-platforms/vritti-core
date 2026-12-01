ALTER POLICY "owner_insert" ON "commerce"."supplier_legal_entities" TO public WITH CHECK (coalesce((
  case
    when cast(nullif(current_setting('app.site_id', true), '') as uuid) is not null then false
    when (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) then false
    when cast(nullif(current_setting('app.le_id', true), '') as uuid) is not null then legal_entity_id = cast(nullif(current_setting('app.le_id', true), '') as uuid)
    else false
  end) or (cast(nullif(current_setting('app.org_id', true), '') as uuid) is not null and cast(nullif(current_setting('app.le_id', true), '') as uuid) is null and cast(nullif(current_setting('app.site_id', true), '') as uuid) is null and not (cast(nullif(current_setting('app.site_group_id', true), '') as uuid) is not null or cast(nullif(current_setting('app.purchasing_org_id', true), '') as uuid) is not null) and legal_entity_id is not null), false));