-- RentEquip ma'lumotlar bazasi sxemasi (PostgreSQL 14+)
-- Pul summalari so'mda, butun son (bigint). Sanalar — date, vaqt — timestamptz.
CREATE EXTENSION IF NOT EXISTS btree_gist;   -- ikki marta bron qilishni taqiqlovchi EXCLUDE uchun
CREATE EXTENSION IF NOT EXISTS pgcrypto;     -- gen_random_uuid()


CREATE TABLE companies (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  inn         char(9) UNIQUE,
  address     text,
  director    text,
  bank        jsonb NOT NULL DEFAULT '{}',
  credit_limit bigint NOT NULL DEFAULT 0,
  credit_used  bigint NOT NULL DEFAULT 0 CHECK (credit_used >= 0),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  phone         text NOT NULL UNIQUE CHECK (phone ~ '^\+998\d{9}$'),
  password_hash text NOT NULL,
  roles         text[] NOT NULL CHECK (roles <@ ARRAY['renter','owner','admin']::text[] AND cardinality(roles) > 0),
  person_type   text NOT NULL DEFAULT 'co' CHECK (person_type IN ('co','pp')),
  company_id    uuid REFERENCES companies(id),
  avatar_url    text,
  verified      boolean NOT NULL DEFAULT false,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active','review','watch','blocked','deleted')),
  failed_logins int NOT NULL DEFAULT 0,
  locked_until  timestamptz,
  rating        numeric(3,2),
  rating_count  int NOT NULL DEFAULT 0,
  two_factor    boolean NOT NULL DEFAULT false,
  notify_prefs  jsonb NOT NULL DEFAULT '{}',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE staff (
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      text NOT NULL DEFAULT 'Prorab',
  perms      jsonb NOT NULL DEFAULT '{"book":true,"pay":false,"act":true}',
  PRIMARY KEY (company_id, user_id)
);

CREATE TABLE categories (
  id     text PRIMARY KEY,
  name   text NOT NULL,
  sort   int NOT NULL DEFAULT 0
);
CREATE TABLE subcategories (
  id          serial PRIMARY KEY,
  category_id text NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name        text NOT NULL,
  types       text[] NOT NULL DEFAULT '{}',
  UNIQUE (category_id, name)
);
CREATE TABLE spec_fields (
  id          serial PRIMARY KEY,
  category_id text NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  label       text NOT NULL,
  sort        int NOT NULL DEFAULT 0
);

CREATE TABLE equipment (
  id               serial PRIMARY KEY,
  owner_id         uuid NOT NULL REFERENCES users(id),
  category_id      text NOT NULL REFERENCES categories(id),
  sub              text NOT NULL,
  type             text NOT NULL DEFAULT '',
  name             text NOT NULL,
  brand            text NOT NULL,
  model            text NOT NULL,
  year             int NOT NULL CHECK (year BETWEEN 1970 AND 2100),
  condition        text NOT NULL DEFAULT 'Yaxshi',
  status           text NOT NULL DEFAULT 'review' CHECK (status IN ('draft','review','active','rented','repair','inactive','rejected','deleted')),
  reject_reason    text,
  city             text NOT NULL,
  area             text NOT NULL DEFAULT '',
  lat              numeric(9,6),
  lng              numeric(9,6),
  map_x            numeric(5,2),
  map_y            numeric(5,2),
  price_hour       bigint NOT NULL DEFAULT 0 CHECK (price_hour >= 0),
  price_day        bigint NOT NULL CHECK (price_day > 0),
  min_days         int NOT NULL DEFAULT 1 CHECK (min_days >= 1),
  min_hours        int NOT NULL DEFAULT 4 CHECK (min_hours >= 0),
  operator_price   bigint NOT NULL DEFAULT 0,
  operator_required boolean NOT NULL DEFAULT false,
  operator_included boolean NOT NULL DEFAULT false,
  delivery_per_km  bigint NOT NULL DEFAULT 0,
  delivery_min     bigint NOT NULL DEFAULT 0,
  self_pickup      boolean NOT NULL DEFAULT false,
  insured          boolean NOT NULL DEFAULT false,
  insurance_policy jsonb,
  deposit          bigint NOT NULL DEFAULT 0 CHECK (deposit >= 0),
  promo_pct        int NOT NULL DEFAULT 0 CHECK (promo_pct BETWEEN 0 AND 50),
  capacity_t       numeric(8,2) NOT NULL DEFAULT 0,
  power_kw         numeric(8,2) NOT NULL DEFAULT 0,
  specs            jsonb NOT NULL DEFAULT '{}',
  photos           text[] NOT NULL DEFAULT '{}',
  rating           numeric(3,2),
  reviews_count    int NOT NULL DEFAULT 0,
  rentals_count    int NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON equipment (status, category_id);
CREATE INDEX ON equipment (owner_id);

-- Bandlik bloklari. [start, end) daterange. EXCLUDE — bitta uskunaga kesishgan ikki blok yozilishini
-- bazaning o'zi rad etadi: bir vaqtda ikki kishi bir xil sanani bron qila olmaydi (xato kodi 23P01).
CREATE TABLE blocks (
  id           bigserial PRIMARY KEY,
  equipment_id int NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  period       daterange NOT NULL CHECK (NOT isempty(period)),
  kind         text NOT NULL CHECK (kind IN ('hold','pending','booked','manual')),
  order_id     int,
  user_id      uuid REFERENCES users(id),
  expires_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  EXCLUDE USING gist (equipment_id WITH =, period WITH &&)
);
CREATE INDEX ON blocks (expires_at) WHERE kind = 'hold';

CREATE SEQUENCE order_no START 1050;
CREATE TABLE orders (
  id             int PRIMARY KEY DEFAULT nextval('order_no'),
  equipment_id   int NOT NULL REFERENCES equipment(id),
  renter_id      uuid NOT NULL REFERENCES users(id),
  owner_id       uuid NOT NULL REFERENCES users(id),
  status         text NOT NULL CHECK (status IN ('pending','awaiting_payment','paid','delivering','active','returning','completed','rejected','cancelled','disputed')),
  mode           text NOT NULL CHECK (mode IN ('day','hour','month')),
  start_date     date NOT NULL,
  end_date       date NOT NULL CHECK (end_date >= start_date),
  start_time     time,
  end_time       time,
  operator       boolean NOT NULL DEFAULT false,
  operator_name  text,
  delivery_type  text NOT NULL DEFAULT 'self' CHECK (delivery_type IN ('self','owner','partner','included')),
  delivery_km    int NOT NULL DEFAULT 0,
  insurance      text NOT NULL DEFAULT 'none' CHECK (insurance IN ('none','basic','ext')),
  address        text,
  project        text,
  delivery_window text,
  payer          text,
  pricing        jsonb NOT NULL,           -- buyurtma paytidagi narx hisob-kitobi (keyin narx o'zgarsa ham saqlanadi)
  total          bigint NOT NULL CHECK (total >= 0),
  deposit        bigint NOT NULL CHECK (deposit >= 0),
  paid           bigint NOT NULL DEFAULT 0 CHECK (paid >= 0),
  deposit_paid   boolean NOT NULL DEFAULT false,
  reply_deadline timestamptz,
  completed_at   timestamptz,
  refund_at      date,
  claim_amount   bigint,
  claim_reason   text,
  claim_status   text CHECK (claim_status IN ('pending','accepted','disputed','resolved')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (paid <= total)
);
CREATE INDEX ON orders (renter_id, created_at DESC);
CREATE INDEX ON orders (owner_id, created_at DESC);
CREATE INDEX ON orders (status, reply_deadline);
ALTER TABLE blocks ADD CONSTRAINT blocks_order_fk FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE;

CREATE TABLE order_history (
  id       bigserial PRIMARY KEY,
  order_id int NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status   text NOT NULL,
  note     text,
  actor_id uuid REFERENCES users(id),
  at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  id           bigserial PRIMARY KEY,
  order_id     int NOT NULL REFERENCES orders(id),
  kind         text NOT NULL CHECK (kind IN ('prepay','rest','full','corp','deposit','refund','payout','deposit_refund','deposit_withhold')),
  amount       bigint NOT NULL CHECK (amount >= 0),
  method       text,
  provider_ref text,
  status       text NOT NULL DEFAULT 'succeeded' CHECK (status IN ('pending','succeeded','failed','scheduled')),
  due_date     date,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE acts (
  id            bigserial PRIMARY KEY,
  order_id      int NOT NULL REFERENCES orders(id),
  kind          text NOT NULL CHECK (kind IN ('handover','return')),
  moto_hours    text NOT NULL,
  fuel          text,
  defects       text,
  photos        text[] NOT NULL CHECK (cardinality(photos) > 0),
  signed_owner  boolean NOT NULL CHECK (signed_owner),
  signed_renter boolean NOT NULL CHECK (signed_renter),
  hash          text NOT NULL,
  created_by    uuid REFERENCES users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, kind)
);
-- Dalolatnomani o'zgartirib yoki o'chirib bo'lmaydi
CREATE OR REPLACE FUNCTION acts_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Dalolatnomani o''zgartirib bo''lmaydi' USING ERRCODE = 'check_violation'; END $$;
CREATE TRIGGER acts_no_update BEFORE UPDATE OR DELETE ON acts FOR EACH ROW EXECUTE FUNCTION acts_immutable();

CREATE TABLE contracts (
  order_id         int PRIMARY KEY REFERENCES orders(id),
  number           text NOT NULL UNIQUE,
  body             text NOT NULL,
  signed_renter_at timestamptz,
  signed_owner_at  timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE reviews (
  id             bigserial PRIMARY KEY,
  order_id       int NOT NULL REFERENCES orders(id),
  author_id      uuid NOT NULL REFERENCES users(id),
  target_user_id uuid NOT NULL REFERENCES users(id),
  equipment_id   int REFERENCES equipment(id),
  stars          int NOT NULL CHECK (stars BETWEEN 1 AND 5),
  scores         jsonb NOT NULL DEFAULT '{}',
  body           text,
  hidden         boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, author_id)
);

CREATE TABLE messages (
  id             bigserial PRIMARY KEY,
  order_id       int NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  sender_id      uuid NOT NULL REFERENCES users(id),
  body           text NOT NULL,
  attachment_url text,
  read_at        timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON messages (order_id, created_at);

CREATE TABLE notifications (
  id         bigserial PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      text NOT NULL,
  body       text NOT NULL DEFAULT '',
  link       text,
  read       boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON notifications (user_id, read, created_at DESC);

CREATE TABLE requests (
  id          serial PRIMARY KEY,
  renter_id   uuid NOT NULL REFERENCES users(id),
  category_id text NOT NULL REFERENCES categories(id),
  body        text NOT NULL,
  start_date  date NOT NULL,
  days        int NOT NULL CHECK (days > 0),
  address     text NOT NULL,
  budget      bigint,
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE offers (
  id           serial PRIMARY KEY,
  request_id   int NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  equipment_id int NOT NULL REFERENCES equipment(id),
  owner_id     uuid NOT NULL REFERENCES users(id),
  price_day    bigint NOT NULL CHECK (price_day > 0),
  note         text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (request_id, equipment_id)
);

CREATE TABLE insurance_claims (
  id         serial PRIMARY KEY,
  order_id   int NOT NULL REFERENCES orders(id),
  user_id    uuid NOT NULL REFERENCES users(id),
  body       text NOT NULL,
  status     text NOT NULL DEFAULT 'review' CHECK (status IN ('review','docs','paid','rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE favorites (
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  equipment_id int NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, equipment_id)
);
CREATE TABLE saved_searches (
  id         serial PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label      text NOT NULL,
  filters    jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE audit_log (
  id        bigserial PRIMARY KEY,
  actor_id  uuid REFERENCES users(id),
  action    text NOT NULL,
  entity    text,
  entity_id text,
  data      jsonb,
  at        timestamptz NOT NULL DEFAULT now()
);
