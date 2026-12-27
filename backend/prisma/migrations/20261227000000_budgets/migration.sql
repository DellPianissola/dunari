CREATE TABLE "budgets" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "category_id" UUID NOT NULL,
    "fixed_cents" INTEGER NOT NULL,
    "percent_bps" INTEGER NOT NULL,
    "start_month" DATE NOT NULL,
    "end_month" DATE,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "budgets_space_id_change_seq_idx" ON "budgets"("space_id", "change_seq");
CREATE INDEX "budgets_category_id_idx" ON "budgets"("category_id");

ALTER TABLE "budgets" ADD CONSTRAINT "budgets_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "budgets" ADD CONSTRAINT "budgets_fixed_cents_check" CHECK ("fixed_cents" BETWEEN 0 AND 999999999);
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_percent_bps_check" CHECK ("percent_bps" BETWEEN 0 AND 10000);
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_target_check" CHECK ("fixed_cents" > 0 OR "percent_bps" > 0);
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_months_check" CHECK ("end_month" IS NULL OR "end_month" >= "start_month");

ALTER TABLE "budgets" ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_rows ON "budgets" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
