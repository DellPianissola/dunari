ALTER TABLE "expenses" DROP CONSTRAINT "expenses_spent_by_id_fkey";
ALTER TABLE "incomes" DROP CONSTRAINT "incomes_member_id_fkey";
ALTER TABLE "space_members" DROP CONSTRAINT "space_members_user_id_fkey";

ALTER TABLE "expenses" ADD CONSTRAINT "expenses_spent_by_member_fkey" FOREIGN KEY ("space_id", "spent_by_id") REFERENCES "space_members"("space_id", "user_id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_member_fkey" FOREIGN KEY ("space_id", "member_id") REFERENCES "space_members"("space_id", "user_id") ON DELETE NO ACTION ON UPDATE CASCADE;

CREATE FUNCTION app_delete_space(p_space uuid) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
  AS $$
BEGIN
  IF p_space NOT IN (SELECT app_owned_space_ids()) THEN
    RAISE EXCEPTION 'not the owner of this space';
  END IF;
  DELETE FROM expenses WHERE space_id = p_space;
  DELETE FROM incomes WHERE space_id = p_space;
  DELETE FROM spaces WHERE id = p_space;
END $$;

CREATE OR REPLACE FUNCTION app_redeem_invite(p_code_hash text, p_max_members integer)
  RETURNS TABLE (outcome text, joined_space uuid)
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
  AS $$
DECLARE
  v_invite space_invites%ROWTYPE;
  v_user uuid := app_user_id();
BEGIN
  PERFORM 1 FROM users WHERE id = v_user FOR KEY SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'app.user_id is not an account';
  END IF;
  SELECT * INTO v_invite FROM space_invites WHERE code_hash = p_code_hash;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'unknown'::text, NULL::uuid;
    RETURN;
  END IF;
  PERFORM 1 FROM spaces WHERE id = v_invite.space_id FOR NO KEY UPDATE;
  SELECT * INTO v_invite FROM space_invites WHERE id = v_invite.id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT 'unknown'::text, NULL::uuid;
    RETURN;
  END IF;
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
