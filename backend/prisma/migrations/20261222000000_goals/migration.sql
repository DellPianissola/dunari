CREATE TABLE "goals" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "fixed_cents" INTEGER NOT NULL,
    "percent_bps" INTEGER NOT NULL,
    "start_month" DATE NOT NULL,
    "end_month" DATE,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "goals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "goal_contributions" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "goal_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "goal_contributions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "goals_space_id_change_seq_idx" ON "goals"("space_id", "change_seq");
CREATE INDEX "goal_contributions_space_id_change_seq_idx" ON "goal_contributions"("space_id", "change_seq");
CREATE INDEX "goal_contributions_goal_id_idx" ON "goal_contributions"("goal_id");

ALTER TABLE "goals" ADD CONSTRAINT "goals_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "goal_contributions" ADD CONSTRAINT "goal_contributions_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "goal_contributions" ADD CONSTRAINT "goal_contributions_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "goals" ADD CONSTRAINT "goals_fixed_cents_check" CHECK ("fixed_cents" BETWEEN 0 AND 999999999);
ALTER TABLE "goals" ADD CONSTRAINT "goals_percent_bps_check" CHECK ("percent_bps" BETWEEN 0 AND 10000);
ALTER TABLE "goals" ADD CONSTRAINT "goals_target_check" CHECK ("fixed_cents" > 0 OR "percent_bps" > 0);
ALTER TABLE "goals" ADD CONSTRAINT "goals_months_check" CHECK ("end_month" IS NULL OR "end_month" >= "start_month");
ALTER TABLE "goal_contributions" ADD CONSTRAINT "goal_contributions_amount_cents_check" CHECK ("amount_cents" BETWEEN 1 AND 999999999);

ALTER TABLE "goals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "goal_contributions" ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_rows ON "goals" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
CREATE POLICY member_rows ON "goal_contributions" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
