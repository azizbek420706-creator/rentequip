-- To'lov dalili (chek surati) va to'lov nizolari
ALTER TABLE payments ADD COLUMN IF NOT EXISTS proof_url text;
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE payments ADD CONSTRAINT payments_status_check CHECK (status IN ('review','rejected','disputed','pending','succeeded','failed','scheduled'));
-- Ijarachi «to'ladim» degan, ega «kelmadi» degan (yoki javob bermagan) holat: {"at":..., "by":"renter|system", "note":"..."}
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pay_dispute jsonb;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS agreed_at timestamptz;
CREATE INDEX IF NOT EXISTS orders_pay_dispute_idx ON orders ((pay_dispute IS NOT NULL)) WHERE pay_dispute IS NOT NULL;
