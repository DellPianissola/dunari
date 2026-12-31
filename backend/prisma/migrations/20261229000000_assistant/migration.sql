ALTER TABLE "users" ADD COLUMN "assistant_access" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "space_members" ADD COLUMN "assistant_consent_at" TIMESTAMPTZ;

CREATE TABLE "assistant_usage" (
    "user_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "tokens" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "assistant_usage_pkey" PRIMARY KEY ("user_id","month")
);

ALTER TABLE "assistant_usage" ADD CONSTRAINT "assistant_usage_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE FUNCTION app_set_assistant_consent(p_space uuid, p_given boolean) RETURNS void
  LANGUAGE sql SECURITY DEFINER SET search_path = public
  AS $$
  UPDATE space_members
     SET assistant_consent_at = CASE WHEN p_given THEN COALESCE(assistant_consent_at, now()) END
   WHERE space_id = p_space AND user_id = app_user_id() AND left_at IS NULL
$$;
