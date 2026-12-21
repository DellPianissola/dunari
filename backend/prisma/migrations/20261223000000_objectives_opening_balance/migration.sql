CREATE TABLE "objectives" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "target_cents" INTEGER NOT NULL,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "objectives_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "objective_deposits" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "objective_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "objective_deposits_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "opening_balances" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "amount_cents" INTEGER NOT NULL,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "opening_balances_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "objectives_space_id_change_seq_idx" ON "objectives"("space_id", "change_seq");
CREATE INDEX "objective_deposits_space_id_change_seq_idx" ON "objective_deposits"("space_id", "change_seq");
CREATE INDEX "objective_deposits_objective_id_idx" ON "objective_deposits"("objective_id");
CREATE INDEX "opening_balances_space_id_change_seq_idx" ON "opening_balances"("space_id", "change_seq");

ALTER TABLE "objectives" ADD CONSTRAINT "objectives_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "objective_deposits" ADD CONSTRAINT "objective_deposits_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "objective_deposits" ADD CONSTRAINT "objective_deposits_objective_id_fkey" FOREIGN KEY ("objective_id") REFERENCES "objectives"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "opening_balances" ADD CONSTRAINT "opening_balances_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "objectives" ADD CONSTRAINT "objectives_target_cents_check" CHECK ("target_cents" BETWEEN 1 AND 999999999);
ALTER TABLE "objective_deposits" ADD CONSTRAINT "objective_deposits_amount_cents_check" CHECK ("amount_cents" BETWEEN 1 AND 999999999);
ALTER TABLE "opening_balances" ADD CONSTRAINT "opening_balances_amount_cents_check" CHECK ("amount_cents" BETWEEN -999999999 AND 999999999);

ALTER TABLE "objectives" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "objective_deposits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "opening_balances" ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_rows ON "objectives" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
CREATE POLICY member_rows ON "objective_deposits" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
CREATE POLICY member_rows ON "opening_balances" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
