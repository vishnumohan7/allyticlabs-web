CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'editor' NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_role_check" CHECK ("users"."role" in ('admin', 'editor'))
);
--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "body_markdown" text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_key" ON "users" USING btree ("email");--> statement-breakpoint
-- Data migration: convert the structured jsonb bodies into Markdown
-- (## heading, paragraphs, "- " list items, "> " callout), keeping section order.
UPDATE "posts" SET "body_markdown" = coalesce((
  SELECT string_agg(
    '## ' || (s->>'heading') || E'\n\n'
      || coalesce((SELECT string_agg(p, E'\n\n') FROM jsonb_array_elements_text(coalesce(s->'paragraphs', '[]'::jsonb)) AS p), '')
      || coalesce(E'\n\n' || (SELECT string_agg('- ' || l, E'\n') FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(s->'list') = 'array' THEN s->'list' ELSE '[]'::jsonb END) AS l), '')
      || coalesce(E'\n\n> ' || (s->>'callout'), ''),
    E'\n\n' ORDER BY ord)
  FROM jsonb_array_elements("body") WITH ORDINALITY AS t(s, ord)
), '')
WHERE "body_markdown" = '' AND jsonb_typeof("body") = 'array';
