CREATE TYPE "SpaceRole" AS ENUM ('OWNER', 'MEMBER');
CREATE TYPE "ExpenseKind" AS ENUM ('ONE_OFF', 'INSTALLMENT', 'RECURRING');

CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "refresh_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

CREATE TABLE "spaces" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "change_seq" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "spaces_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "space_members" (
    "space_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "SpaceRole" NOT NULL,
    "joined_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "left_at" TIMESTAMPTZ,
    CONSTRAINT "space_members_pkey" PRIMARY KEY ("space_id","user_id")
);
CREATE INDEX "space_members_user_id_idx" ON "space_members"("user_id");

CREATE TABLE "categories" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "archived_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "categories_space_id_change_seq_idx" ON "categories"("space_id", "change_seq");

CREATE TABLE "expenses" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category_id" UUID NOT NULL,
    "spent_by_id" UUID,
    "start_month" DATE NOT NULL,
    "day" INTEGER,
    "kind" "ExpenseKind" NOT NULL,
    "total_cents" INTEGER NOT NULL,
    "installments" INTEGER,
    "first_installment" INTEGER,
    "end_month" DATE,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "expenses_space_id_change_seq_idx" ON "expenses"("space_id", "change_seq");

CREATE TABLE "incomes" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "month" DATE NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "member_id" UUID,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "incomes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "incomes_space_id_change_seq_idx" ON "incomes"("space_id", "change_seq");

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "space_members" ADD CONSTRAINT "space_members_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "space_members" ADD CONSTRAINT "space_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "categories" ADD CONSTRAINT "categories_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE FUNCTION app_space_ids() RETURNS SETOF uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
  AS $$ SELECT space_id FROM space_members WHERE user_id = app_user_id() AND left_at IS NULL $$;

CREATE FUNCTION app_create_space(p_space uuid, p_name text) RETURNS void
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
  AS $$
BEGIN
  IF app_user_id() IS NULL THEN
    RAISE EXCEPTION 'app.user_id is not set';
  END IF;
  INSERT INTO spaces (id, name) VALUES (p_space, p_name);
  INSERT INTO space_members (space_id, user_id, role) VALUES (p_space, app_user_id(), 'OWNER');
END $$;

CREATE FUNCTION app_next_change_seq(p_space uuid) RETURNS integer
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
  AS $$
DECLARE
  next_seq integer;
BEGIN
  IF p_space NOT IN (SELECT app_space_ids()) THEN
    RAISE EXCEPTION 'not a member of this space';
  END IF;
  UPDATE spaces SET change_seq = change_seq + 1 WHERE id = p_space RETURNING change_seq INTO next_seq;
  RETURN next_seq;
END $$;

ALTER TABLE "spaces" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "space_members" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "expenses" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "incomes" ENABLE ROW LEVEL SECURITY;

CREATE POLICY member_reads ON "spaces" FOR SELECT USING (id IN (SELECT app_space_ids()));
CREATE POLICY member_reads ON "space_members" FOR SELECT USING (space_id IN (SELECT app_space_ids()));
CREATE POLICY member_rows ON "categories" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
CREATE POLICY member_rows ON "expenses" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
CREATE POLICY member_rows ON "incomes" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
