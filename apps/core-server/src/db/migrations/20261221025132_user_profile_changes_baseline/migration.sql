-- Starts every existing user's name history with the name and email they have now; what they were called before this
-- is unknown, so the history begins here
INSERT INTO "core"."user_profile_changes" ("organization_id", "user_id", "type", "changes")
SELECT u."organization_id", u."id", 'BASELINE',
  jsonb_build_array(
    jsonb_build_object('field', 'fullName', 'from', NULL, 'to', u."full_name"),
    jsonb_build_object('field', 'email', 'from', NULL, 'to', u."email")
  )
FROM "core"."users" u;
