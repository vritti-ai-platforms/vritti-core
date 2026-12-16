UPDATE "core"."sites" SET "metadata" = ("metadata" - 'pincode') || jsonb_build_object('postalCode', "metadata"->'pincode') WHERE "metadata" ? 'pincode';
