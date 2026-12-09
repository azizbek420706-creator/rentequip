-- To'lov platforma orqali o'tmaydi: ijarachi to'lov turini tanlab ijaraga beruvchiga to'laydi,
-- ijaraga beruvchi to'lovni oldi deb tasdiqlaydi yoki rad etadi.
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('pending','awaiting_payment','payment_review','paid','delivering','active','returning','completed','rejected','cancelled','disputed'));
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_kind_check;
ALTER TABLE payments ADD CONSTRAINT payments_kind_check CHECK (kind IN ('payment','extra','prepay','rest','full','corp','deposit','refund','payout','deposit_refund','deposit_withhold'));
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_status_check;
ALTER TABLE payments ADD CONSTRAINT payments_status_check CHECK (status IN ('review','rejected','pending','succeeded','failed','scheduled'));
ALTER TABLE payments ADD COLUMN IF NOT EXISTS note text;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS decided_by uuid REFERENCES users(id);
ALTER TABLE payments ADD COLUMN IF NOT EXISTS decided_at timestamptz;
-- Ijaraga beruvchining to'lov qabul qilish usullari va rekvizitlari: {"cash":true,"card":"8600 ...","bank":"..."}
ALTER TABLE users ADD COLUMN IF NOT EXISTS pay_info jsonb NOT NULL DEFAULT '{}';
-- Xizmat haqi va platforma promokodi o'chirildi (pul platformadan o'tmaydi)
DELETE FROM settings WHERE key IN ('fee','promoCode');
