CREATE TABLE "space_invites" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "revoked_at" TIMESTAMPTZ,
    CONSTRAINT "space_invites_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "space_invites_code_hash_key" ON "space_invites"("code_hash");
CREATE INDEX "space_invites_space_id_idx" ON "space_invites"("space_id");

ALTER TABLE "space_invites" ADD CONSTRAINT "space_invites_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE FUNCTION app_owned_space_ids() RETURNS SETOF uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $$ SELECT space_id FROM space_members WHERE user_id = app_user_id() AND left_at IS NULL AND role = 'OWNER' $$;

CREATE FUNCTION app_lock_space(p_space uuid) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
  AS $$
BEGIN
  PERFORM 1 FROM spaces WHERE id = p_space AND id IN (SELECT app_space_ids()) FOR NO KEY UPDATE;
END $$;

CREATE FUNCTION app_end_membership(p_space uuid, p_user uuid) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
  AS $$
BEGIN
  IF app_user_id() IS NULL OR (p_user <> app_user_id() AND p_space NOT IN (SELECT app_owned_space_ids())) THEN
    RAISE EXCEPTION 'not allowed to end this membership';
  END IF;
  UPDATE space_members SET left_at = now() WHERE space_id = p_space AND user_id = p_user AND left_at IS NULL;
END $$;

CREATE FUNCTION app_transfer_ownership(p_space uuid, p_user uuid) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
  AS $$
BEGIN
  IF p_space NOT IN (SELECT app_owned_space_ids()) THEN
    RAISE EXCEPTION 'not the owner of this space';
  END IF;
  UPDATE space_members SET role = 'OWNER' WHERE space_id = p_space AND user_id = p_user AND left_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'not an active member of this space';
  END IF;
  UPDATE space_members SET role = 'MEMBER' WHERE space_id = p_space AND user_id = app_user_id() AND user_id <> p_user;
  UPDATE space_invites SET revoked_at = now() WHERE space_id = p_space AND used_at IS NULL AND revoked_at IS NULL;
END $$;

CREATE FUNCTION app_redeem_invite(p_code_hash text, p_max_members integer)
  RETURNS TABLE (outcome text, joined_space uuid)
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
  AS $$
DECLARE
  v_invite space_invites%ROWTYPE;
  v_user uuid := app_user_id();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'app.user_id is not set';
  END IF;
  SELECT * INTO v_invite FROM space_invites WHERE code_hash = p_code_hash;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'unknown'::text, NULL::uuid;
    RETURN;
  END IF;
  PERFORM 1 FROM spaces WHERE id = v_invite.space_id FOR NO KEY UPDATE;
  SELECT * INTO v_invite FROM space_invites WHERE id = v_invite.id FOR UPDATE;
  outcome := CASE
    WHEN v_invite.revoked_at IS NOT NULL THEN 'revoked'
    WHEN v_invite.used_at IS NOT NULL THEN 'used'
    WHEN v_invite.expires_at <= now() THEN 'expired'
    WHEN EXISTS (SELECT 1 FROM space_members m WHERE m.space_id = v_invite.space_id AND m.user_id = v_user AND m.left_at IS NULL) THEN 'member'
    WHEN (SELECT count(*) FROM space_members m WHERE m.space_id = v_invite.space_id AND m.left_at IS NULL) >= p_max_members THEN 'full'
    ELSE 'joined'
  END;
  IF outcome = 'joined' THEN
    INSERT INTO space_members (space_id, user_id, role) VALUES (v_invite.space_id, v_user, 'MEMBER')
      ON CONFLICT (space_id, user_id) DO UPDATE SET role = 'MEMBER', joined_at = now(), left_at = NULL;
    UPDATE space_invites SET used_at = now() WHERE id = v_invite.id;
    joined_space := v_invite.space_id;
  END IF;
  RETURN NEXT;
END $$;

ALTER TABLE "space_invites" ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_rows ON "space_invites" USING (space_id IN (SELECT app_owned_space_ids())) WITH CHECK (space_id IN (SELECT app_owned_space_ids()));

ALTER TABLE "users" ADD COLUMN "email_verified_at" TIMESTAMPTZ;

CREATE TYPE "AccountTokenPurpose" AS ENUM ('EMAIL_CONFIRMATION', 'PASSWORD_RESET');

CREATE TABLE "account_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" "AccountTokenPurpose" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "account_tokens_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "account_tokens_token_hash_key" ON "account_tokens"("token_hash");
CREATE INDEX "account_tokens_user_id_idx" ON "account_tokens"("user_id");

ALTER TABLE "account_tokens" ADD CONSTRAINT "account_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
