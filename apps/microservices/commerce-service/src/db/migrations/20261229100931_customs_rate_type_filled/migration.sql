-- Import duty was worked out at the purchasing rate until now, so each organization starts from that rate type
UPDATE "commerce"."exchange_rate_settings" SET "customs_rate_type_id" = "purchasing_rate_type_id";
