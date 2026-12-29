-- Happy Nails by Ayushi — Complete Neon Postgres Schema & Seed Data
-- Safe to run multiple times (idempotent)

CREATE TABLE IF NOT EXISTS services (
  id SERIAL PRIMARY KEY,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  price_inr INTEGER NOT NULL,
  discount_percent INTEGER NOT NULL DEFAULT 0,
  duration_mins INTEGER DEFAULT 45,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS palettes (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  card_image TEXT,
  aspect DOUBLE PRECISION DEFAULT 1.0,
  nails_grid JSONB NOT NULL DEFAULT '[0.14, 0.23, 0.86, 0.86]',
  hero_index INTEGER DEFAULT 2,
  layers JSONB NOT NULL,
  price_inr INTEGER DEFAULT 1200,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gallery_items (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  caption TEXT DEFAULT '',
  category TEXT DEFAULT 'Studio Work',
  image_url TEXT NOT NULL,
  is_featured BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inquiries (
  id SERIAL PRIMARY KEY,
  reference_code TEXT UNIQUE NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT DEFAULT '',
  inquiry_type TEXT NOT NULL DEFAULT 'appointment',
  service_ids JSONB DEFAULT '[]',
  palette_id TEXT,
  nail_shape TEXT DEFAULT 'Almond',
  nail_size TEXT DEFAULT 'M',
  preferred_date TEXT DEFAULT '',
  preferred_time TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  estimated_total_inr INTEGER DEFAULT 0,
  final_amount_paid_inr INTEGER,
  payment_mode TEXT DEFAULT 'upi',
  status TEXT NOT NULL DEFAULT 'new',
  currency TEXT NOT NULL DEFAULT 'INR',
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  payment_provider TEXT,
  payment_order_id TEXT,
  payment_id TEXT,
  payment_signature TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_confirmed_slot
ON inquiries (preferred_date, preferred_time)
WHERE status IN ('confirmed', 'in_progress')
  AND preferred_date <> ''
  AND preferred_time <> '';

CREATE TABLE IF NOT EXISTS payment_transactions (
  id SERIAL PRIMARY KEY,
  inquiry_id INTEGER REFERENCES inquiries(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,
  provider_order_id TEXT,
  provider_payment_id TEXT,
  amount_paise INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL,
  raw_payload JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS studio_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS blocked_dates (
  id SERIAL PRIMARY KEY,
  blocked_date TEXT UNIQUE NOT NULL,
  reason TEXT DEFAULT 'Studio Closed',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS offers (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  subtitle TEXT DEFAULT '',
  badge TEXT DEFAULT 'Limited Offer',
  discount_text TEXT DEFAULT '',
  poster_url TEXT DEFAULT '',
  valid_until TEXT DEFAULT '',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  is_active BOOLEAN DEFAULT true,
  active_session_id TEXT,
  session_expires_at TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS login_attempts (
  ip_key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS media_assets (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  caption TEXT DEFAULT '',
  media_type TEXT NOT NULL DEFAULT 'image',
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  data_base64 TEXT NOT NULL,
  placement TEXT NOT NULL DEFAULT 'instagram',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Default Settings
INSERT INTO studio_settings (key, value)
VALUES ('active_theme', '{"theme": "default"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

INSERT INTO studio_settings (key, value)
VALUES ('visitor_count', '{"count": 0}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Seed Services (12 core price-list services + Toe Gel)
INSERT INTO services (category, name, description, price_inr, discount_percent, duration_mins, is_active, sort_order)
SELECT v.category, v.name, v.description, v.price_inr, v.discount_percent, v.duration_mins, true, v.sort_order
FROM (VALUES
  ('Gel Polish', 'Hands', 'Long-wear UV/LED gel polish with cuticle care and high-gloss top coat.', 350, 0, 35, 1),
  ('Gel Polish', 'Feet', 'Chip-resistant gel polish for toes with clean shaping and shine.', 350, 0, 35, 2),
  ('Gel Polish', 'Toe Gel', 'Glossy long-lasting gel polish specially prepped for toes.', 599, 4, 45, 3),
  ('Extension', 'Hands (Semi Extension)', 'Natural-looking semi-extension tips with builder gel overlay.', 600, 0, 60, 4),
  ('Extension', 'Feet', 'Clean toe extensions with smooth gel finish.', 500, 0, 50, 5),
  ('Extension', 'Hands (Full Gel Extension)', 'Custom-sculpted full gel extensions with apex structure.', 1500, 0, 90, 6),
  ('Acrylic', 'Hands', 'Durable sculpted acrylic extensions built for length and strength.', 2000, 0, 105, 7),
  ('Add ons', 'French Tips', 'Crisp hand-painted classic, micro, or coloured French tips.', 800, 0, 25, 8),
  ('Add ons', 'Ombre', 'Seamless airbrushed or sponged colour gradient blend.', 800, 0, 25, 9),
  ('Add ons', 'Ombre Glitter', 'Soft gradient fade topped with fine luminous shimmer.', 500, 0, 20, 10),
  ('Add ons', 'Cat Eye', 'Magnetic velvet cat-eye effect with multi-dimensional light shift.', 1200, 0, 30, 11),
  ('Removal', 'Semi Extension Removal', 'Gentle soak-off and nail-plate conditioning.', 250, 0, 25, 12),
  ('Removal', 'Acrylic Removal', 'Safe filing, soak-off, and nourishing cuticle oil finish.', 500, 0, 40, 13)
) AS v(category, name, description, price_inr, discount_percent, duration_mins, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM services LIMIT 1);

-- Seed 10 Real Photo-Card 3D Nail Palettes
INSERT INTO palettes (id, name, subtitle, card_image, aspect, nails_grid, hero_index, layers, price_inr, sort_order)
VALUES
  ('silver', 'Silver Veil', 'Cat-eye gel with gold chrome line art', '/assets/card-silver.webp', 0.9469026548672567, '[0.15575221238938053, 0.23738317757009345, 0.8884955752212389, 0.8467289719626169]', 2, '[{"label":"Base coat","color":"#F1EEE9","material":"Clear builder gel","finish":"Sheer"},{"label":"Colour","color":"#B9BBBF","material":"Silver magnetic cat-eye gel","finish":"Satin shimmer"},{"label":"Art","color":"#C9A24B","material":"Gold chrome foil lines","finish":"Mirror metallic"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1200, 1),
  ('blush', 'Blush Bloom', 'Rose gel, gold wire branches, 3D flowers', '/assets/card-blush.webp', 1.019047619047619, '[0.13714285714285715, 0.22429906542056074, 0.8609523809523809, 0.8691588785046729]', 2, '[{"label":"Base coat","color":"#F6DDD6","material":"Sheer blush builder gel","finish":"Sheer"},{"label":"Colour","color":"#E9A5A0","material":"Rose milk gel","finish":"Glossy cream"},{"label":"Art","color":"#D4AF6A","material":"Gold wire lines, 3D flowers, studs","finish":"Metallic + raised"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1350, 2),
  ('ruby', 'Ruby Croc', 'Cherry jelly gel with croc and gradient art', '/assets/card-ruby.webp', 1.0053571428571428, '[0.14285714285714285, 0.27886323268206037, 0.8571428571428571, 0.8579040852575488]', 2, '[{"label":"Base coat","color":"#F6D9D6","material":"Milky nude gel","finish":"Sheer"},{"label":"Colour","color":"#B3173F","material":"Cherry jelly gel","finish":"Translucent gloss"},{"label":"Art","color":"#7A0F2B","material":"Hand-painted croc scales","finish":"Deep gloss"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1400, 3),
  ('rosegold', 'Rose Molten', 'Rose-gold cat-eye with 3D molten rings & pearls', '/assets/card-rosegold.jpg', 0.985714, '[0.12, 0.09, 0.81, 0.95]', 2, '[{"label":"Base coat","color":"#F5D5D6","material":"Blush builder gel","finish":"Sheer"},{"label":"Colour","color":"#C98A82","material":"Rose-gold magnetic cat-eye","finish":"Velvet shimmer"},{"label":"Art","color":"#D4AF6A","material":"3D gold chrome rings, pearls & petals","finish":"Sculpted 3D"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1450, 4),
  ('peachbloom', 'Peach Blossom', 'Peach-nude gel with 3D hibiscus & dew drops', '/assets/card-peachbloom.jpg', 0.936047, '[0.13, 0.22, 0.81, 0.86]', 2, '[{"label":"Base coat","color":"#FAD5C0","material":"Peach jelly builder gel","finish":"Sheer"},{"label":"Colour","color":"#9EB8D4","material":"Sky-blue French & shell ridges","finish":"Cream gloss"},{"label":"Art","color":"#FFF4EE","material":"3D sculpted flowers & water-drop gel","finish":"Raised 3D"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1400, 5),
  ('champagne', 'Champagne Glitter', 'Sparkling champagne cat-eye with gold tips', '/assets/card-champagne.jpg', 1.177419, '[0.18, 0.21, 0.88, 0.73]', 2, '[{"label":"Base coat","color":"#EFE6DC","material":"Warm neutral builder gel","finish":"Sheer"},{"label":"Colour","color":"#D2C0AA","material":"Diamond champagne cat-eye glitter","finish":"High sparkle"},{"label":"Art","color":"#B89448","material":"Gold chrome French & botanical ink","finish":"Mirror metallic"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1300, 6),
  ('tulip', 'Tulip Garden', 'Blush base with hand-painted tulips & yellow tips', '/assets/card-tulip.jpg', 1.077882, '[0.14, 0.31, 0.85, 0.86]', 2, '[{"label":"Base coat","color":"#F6C7C7","material":"Rosy sheer builder gel","finish":"Sheer"},{"label":"Colour","color":"#EAD04B","material":"Sunny butter-yellow French tips","finish":"Cream gloss"},{"label":"Art","color":"#C92A2A","material":"Hand-painted tulip frames & florals","finish":"Fine detail"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1350, 7),
  ('polka', 'Cherry Polka', 'Burgundy, milk-white & blush polka-star art', '/assets/card-polka.jpg', 1.039124, '[0.17, 0.25, 0.87, 0.87]', 2, '[{"label":"Base coat","color":"#F5C4BE","material":"Milky blush builder gel","finish":"Sheer"},{"label":"Colour","color":"#5E0E1A","material":"Deep cherry-oxblood & milk white","finish":"Rich gloss"},{"label":"Art","color":"#FFFFFF","material":"Retro polka dots & star French tips","finish":"Crisp gloss"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1250, 8),
  ('ocean', 'Ocean Shell', 'Azure wave tips, 3D teal shell & gold palms', '/assets/card-ocean.jpg', 1.045669, '[0.18, 0.29, 0.83, 0.86]', 2, '[{"label":"Base coat","color":"#F2F4F7","material":"Milky pearl-white gel","finish":"Creamy sheer"},{"label":"Colour","color":"#0E7EC7","material":"Ocean wave swirl & metallic teal","finish":"Pearl metallic"},{"label":"Art","color":"#C9A24B","material":"3D sculpted shell, gold foil & palms","finish":"Raised + foil"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1450, 9),
  ('icesilver', 'Ice Silver', 'Frosted silver cat-eye with double gold French', '/assets/card-icesilver.jpg', 0.754688, '[0.30, 0.17, 0.75, 0.68]', 2, '[{"label":"Base coat","color":"#ECEEF0","material":"Frosted clear builder gel","finish":"Sheer"},{"label":"Colour","color":"#B8C2C7","material":"Icy silver velvet cat-eye","finish":"Velvet shimmer"},{"label":"Art","color":"#C9A24B","material":"Double gold chrome tips & petals","finish":"Mirror metallic"},{"label":"Top coat","color":"#FFFFFF","material":"No-wipe gel top coat","finish":"High gloss"}]', 1250, 10)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  subtitle = EXCLUDED.subtitle,
  card_image = EXCLUDED.card_image,
  aspect = EXCLUDED.aspect,
  nails_grid = EXCLUDED.nails_grid,
  layers = EXCLUDED.layers,
  price_inr = EXCLUDED.price_inr,
  sort_order = EXCLUDED.sort_order;

-- Seed 10 Lookbook Gallery Items
INSERT INTO gallery_items (title, caption, category, image_url, is_featured, sort_order)
SELECT v.title, v.caption, v.category, v.image_url, v.is_featured, v.sort_order
FROM (VALUES
  ('Ruby Gloss', 'Deep burgundy gel, almond shape, high-gloss top coat.', 'Studio Work', '/assets/worn-ruby.webp', true, 1),
  ('Champagne Pearl', 'Rose-champagne cat-eye gel with pearl and crystal tip charms.', 'Studio Work', '/assets/worn-champagne.webp', true, 2),
  ('Crimson Almond Gel', 'Classic deep red full-cover gel on sculpted almond nails.', 'Gel Polish', '/assets/IMG_0342.webp', true, 3),
  ('Espresso Starburst', 'Rich chocolate brown paired with blush chrome starbursts.', 'Nail Art', '/assets/IMG_0352.webp', true, 4),
  ('Blush & Gold French', 'Double-lined gold chrome and pearl-white French tips.', 'French Tips', '/assets/IMG_9082.webp', false, 5),
  ('Velvet Croc & Starlight', 'Burgundy croc texture accented with blush gold-rimmed stars.', 'Nail Art', '/assets/IMG_9203.webp', false, 6),
  ('Lavender 3D Floral', 'Delicate sculpted 3D blossoms with gold wire detailing.', '3D Art', '/assets/IMG_9417.webp', false, 7),
  ('Butter Yellow French', 'Soft pastel yellow French tips with minimalist gold stars.', 'French Tips', '/assets/IMG_0386.webp', false, 8),
  ('Pastel Starlight Cat-Eye', 'Dreamy blue, blush, and cream cat-eye with raised gold stars.', 'Cat Eye', '/assets/IMG_9215.webp', false, 9),
  ('Tortoise Shell & Pearl', 'Warm tortoise-shell tips with 3D pearl and gold ring accents.', 'Nail Art', '/assets/IMG_9894.webp', false, 10)
) AS v(title, caption, category, image_url, is_featured, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM gallery_items LIMIT 1);

-- Public endpoint rate limits table
CREATE TABLE IF NOT EXISTS public_rate_limits (
  rate_key TEXT PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable Row-Level Security (RLS) on every table & lock down PUBLIC privileges
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;

ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE palettes ENABLE ROW LEVEL SECURITY;
ALTER TABLE gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocked_dates ENABLE ROW LEVEL SECURITY;
ALTER TABLE offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public_rate_limits ENABLE ROW LEVEL SECURITY;

-- Public read-only policies for non-sensitive catalog tables (for Neon Data API / non-owner roles)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'services' AND policyname = 'public_read_active_services') THEN
    CREATE POLICY public_read_active_services ON services FOR SELECT USING (is_active = true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'palettes' AND policyname = 'public_read_active_palettes') THEN
    CREATE POLICY public_read_active_palettes ON palettes FOR SELECT USING (is_active = true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'gallery_items' AND policyname = 'public_read_active_gallery') THEN
    CREATE POLICY public_read_active_gallery ON gallery_items FOR SELECT USING (is_active = true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'offers' AND policyname = 'public_read_active_offers') THEN
    CREATE POLICY public_read_active_offers ON offers FOR SELECT USING (is_active = true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'blocked_dates' AND policyname = 'public_read_blocked_dates') THEN
    CREATE POLICY public_read_blocked_dates ON blocked_dates FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'studio_settings' AND policyname = 'public_read_studio_settings') THEN
    CREATE POLICY public_read_studio_settings ON studio_settings FOR SELECT USING (key IN ('active_theme', 'visitor_count'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'media_assets' AND policyname = 'public_read_active_media') THEN
    CREATE POLICY public_read_active_media ON media_assets FOR SELECT USING (is_active = true);
  END IF;
  -- Sensitive tables: explicitly deny all non-owner access
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'admins' AND policyname = 'deny_all_admins') THEN
    CREATE POLICY deny_all_admins ON admins FOR ALL USING (false);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'login_attempts' AND policyname = 'deny_all_login_attempts') THEN
    CREATE POLICY deny_all_login_attempts ON login_attempts FOR ALL USING (false);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'inquiries' AND policyname = 'deny_all_inquiries') THEN
    CREATE POLICY deny_all_inquiries ON inquiries FOR ALL USING (false);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'payment_transactions' AND policyname = 'deny_all_payment_tx') THEN
    CREATE POLICY deny_all_payment_tx ON payment_transactions FOR ALL USING (false);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'public_rate_limits' AND policyname = 'deny_all_rate_limits') THEN
    CREATE POLICY deny_all_rate_limits ON public_rate_limits FOR ALL USING (false);
  END IF;
END $$;
