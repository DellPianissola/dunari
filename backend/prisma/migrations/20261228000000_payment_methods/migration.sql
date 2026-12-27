CREATE TABLE "payment_methods" (
    "id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "owner_id" UUID,
    "closing_day" INTEGER,
    "position" INTEGER NOT NULL,
    "archived_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "change_seq" INTEGER NOT NULL,
    CONSTRAINT "payment_methods_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "payment_methods_space_id_change_seq_idx" ON "payment_methods"("space_id", "change_seq");

ALTER TABLE "payment_methods" ADD CONSTRAINT "payment_methods_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payment_methods" ADD CONSTRAINT "payment_methods_owner_fkey" FOREIGN KEY ("space_id", "owner_id") REFERENCES "space_members"("space_id", "user_id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "payment_methods" ADD CONSTRAINT "payment_methods_closing_day_check" CHECK ("closing_day" BETWEEN 1 AND 31);

ALTER TABLE "payment_methods" ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_rows ON "payment_methods" USING (space_id IN (SELECT app_space_ids())) WITH CHECK (space_id IN (SELECT app_space_ids()));

ALTER TABLE "expenses" ADD COLUMN "paid_with_id" UUID;
ALTER TABLE "expenses" ADD COLUMN "after_closing" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_paid_with_id_fkey" FOREIGN KEY ("paid_with_id") REFERENCES "payment_methods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "expenses_paid_with_id_idx" ON "expenses"("paid_with_id");
