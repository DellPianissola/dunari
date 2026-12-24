CREATE TABLE "applied_operations" (
    "space_id" UUID NOT NULL,
    "op_id" UUID NOT NULL,
    "applied_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "applied_operations_pkey" PRIMARY KEY ("space_id","op_id")
);

ALTER TABLE "applied_operations" ADD CONSTRAINT "applied_operations_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_spent_by_id_fkey" FOREIGN KEY ("spent_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "expenses" ADD CONSTRAINT "expenses_total_cents_check" CHECK ("total_cents" BETWEEN 1 AND 999999999);
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_day_check" CHECK ("day" BETWEEN 1 AND 31);
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_installments_check" CHECK (
  CASE WHEN "kind" = 'INSTALLMENT'
    THEN "installments" IS NOT NULL AND "first_installment" IS NOT NULL
      AND "installments" BETWEEN 2 AND 24
      AND "first_installment" BETWEEN 1 AND "installments"
      AND "total_cents" >= "installments"
    ELSE "installments" IS NULL AND "first_installment" IS NULL
  END
);
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_amount_cents_check" CHECK ("amount_cents" BETWEEN 1 AND 999999999);

ALTER TABLE "applied_operations" ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_rows ON "applied_operations" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));
