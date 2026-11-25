-- =============================================================================
-- RAZA FABRICATION - PostgreSQL Schema & Row Level Security (Supabase)
-- Run this script once in Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Automatic updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- 2. Admin Users table (strictly controlled; never writable by public registration)
CREATE TABLE IF NOT EXISTS public.admin_users (
  id BIGSERIAL PRIMARY KEY,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'ADMIN' CHECK (role = 'ADMIN'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helper function for RLS policies (SECURITY DEFINER avoids infinite recursion)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.auth_user_id = auth.uid()
      AND au.is_active = TRUE
  );
$$;

-- 3. Customers table (linked to Supabase Auth auth.users)
CREATE TABLE IF NOT EXISTS public.customers (
  id BIGSERIAL PRIMARY KEY,
  auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Sundargarh',
  pincode TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Categories table
CREATE TABLE IF NOT EXISTS public.categories (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  collection_group TEXT NOT NULL CHECK (collection_group IN ('STEEL', 'IRON', 'ADDITIONAL')),
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Products table
CREATE TABLE IF NOT EXISTS public.products (
  id BIGSERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category_slug TEXT NOT NULL,
  collection_group TEXT NOT NULL CHECK (collection_group IN ('STEEL', 'IRON', 'ADDITIONAL')),
  product_type TEXT NOT NULL,
  material TEXT NOT NULL,
  design_style TEXT NOT NULL,
  description TEXT NOT NULL,
  pricing_type TEXT NOT NULL DEFAULT 'QUOTE' CHECK (pricing_type IN ('FIXED', 'QUOTE')),
  price_inr INTEGER CHECK (price_inr IS NULL OR price_inr >= 0),
  customization_options JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL,
  gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_real_photo BOOLEAN NOT NULL DEFAULT FALSE,
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Projects table
CREATE TABLE IF NOT EXISTS public.projects (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  category TEXT NOT NULL,
  material TEXT NOT NULL,
  description TEXT NOT NULL,
  image_url TEXT NOT NULL,
  is_real_photo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Bookings table (custom fabrication bookings with dimensions & delivery info)
CREATE TABLE IF NOT EXISTS public.bookings (
  id BIGSERIAL PRIMARY KEY,
  booking_code TEXT NOT NULL UNIQUE,
  customer_id BIGINT REFERENCES public.customers(id) ON DELETE SET NULL,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  product_id BIGINT REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  dimensions TEXT NOT NULL DEFAULT '',
  material TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 500),
  estimated_price_inr INTEGER CHECK (estimated_price_inr IS NULL OR estimated_price_inr >= 0),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  delivery_address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Sundargarh',
  pincode TEXT NOT NULL DEFAULT '',
  booking_status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    booking_status IN ('Pending', 'Confirmed', 'In Progress', 'Completed', 'Dispatched', 'Delivered', 'Cancelled')
  ),
  preferred_date DATE,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Orders table
CREATE TABLE IF NOT EXISTS public.orders (
  id BIGSERIAL PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  customer_id BIGINT REFERENCES public.customers(id) ON DELETE SET NULL,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  booking_id BIGINT REFERENCES public.bookings(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  delivery_address TEXT NOT NULL,
  city TEXT NOT NULL,
  pincode TEXT NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('COD', 'RAZORPAY')),
  payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
  order_status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    order_status IN ('Pending', 'Confirmed', 'In Progress', 'Completed', 'Dispatched', 'Delivered', 'Cancelled')
  ),
  subtotal_inr INTEGER NOT NULL CHECK (subtotal_inr >= 0),
  delivery_inr INTEGER NOT NULL DEFAULT 0 CHECK (delivery_inr >= 0),
  total_inr INTEGER NOT NULL CHECK (total_inr >= 0),
  razorpay_order_id TEXT NOT NULL DEFAULT '',
  razorpay_payment_id TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Order Items table
CREATE TABLE IF NOT EXISTS public.order_items (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id BIGINT REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  image_url TEXT NOT NULL DEFAULT '',
  dimensions TEXT NOT NULL DEFAULT '',
  unit_price_inr INTEGER NOT NULL CHECK (unit_price_inr >= 0),
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 500),
  selected_options TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Delivery Details table (linked to orders & bookings)
CREATE TABLE IF NOT EXISTS public.delivery_details (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT REFERENCES public.orders(id) ON DELETE CASCADE,
  booking_id BIGINT REFERENCES public.bookings(id) ON DELETE CASCADE,
  customer_id BIGINT REFERENCES public.customers(id) ON DELETE SET NULL,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  recipient_name TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Sundargarh',
  pincode TEXT NOT NULL DEFAULT '',
  expected_delivery_date DATE,
  actual_delivery_date DATE,
  delivery_status TEXT NOT NULL DEFAULT 'Pending' CHECK (
    delivery_status IN ('Pending', 'Confirmed', 'In Progress', 'Completed', 'Dispatched', 'Delivered', 'Cancelled')
  ),
  tracking_number TEXT NOT NULL DEFAULT '',
  carrier_or_driver TEXT NOT NULL DEFAULT '',
  delivery_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Payments table
CREATE TABLE IF NOT EXISTS public.payments (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT REFERENCES public.orders(id) ON DELETE CASCADE,
  booking_id BIGINT REFERENCES public.bookings(id) ON DELETE SET NULL,
  customer_id BIGINT REFERENCES public.customers(id) ON DELETE SET NULL,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('COD', 'RAZORPAY', 'UPI', 'BANK_TRANSFER')),
  payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
  amount_inr INTEGER NOT NULL CHECK (amount_inr >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  razorpay_order_id TEXT NOT NULL DEFAULT '',
  razorpay_payment_id TEXT NOT NULL DEFAULT '',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. Enquiries table
CREATE TABLE IF NOT EXISTS public.enquiries (
  id BIGSERIAL PRIMARY KEY,
  customer_id BIGINT REFERENCES public.customers(id) ON DELETE SET NULL,
  auth_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL DEFAULT '',
  product_id BIGINT REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL DEFAULT '',
  required_product TEXT NOT NULL,
  dimensions TEXT NOT NULL DEFAULT '',
  material_preference TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 500),
  reference_image_url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  enquiry_type TEXT NOT NULL DEFAULT 'QUOTE' CHECK (enquiry_type IN ('QUOTE', 'CONTACT')),
  status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CONTACTED', 'QUOTED', 'CLOSED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Gallery Images table
CREATE TABLE IF NOT EXISTS public.gallery_images (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  media_url TEXT NOT NULL,
  storage_provider TEXT NOT NULL DEFAULT 'seed',
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Workshop Videos table
CREATE TABLE IF NOT EXISTS public.workshop_videos (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  media_url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL DEFAULT '',
  storage_provider TEXT NOT NULL DEFAULT 'seed',
  published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Site Settings table
CREATE TABLE IF NOT EXISTS public.site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- Indexes for fast queries
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_bookings_auth_user ON public.bookings(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_customer ON public.bookings(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_auth_user ON public.orders(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_delivery_order ON public.delivery_details(order_id);
CREATE INDEX IF NOT EXISTS idx_delivery_booking ON public.delivery_details(booking_id);
CREATE INDEX IF NOT EXISTS idx_delivery_auth_user ON public.delivery_details(auth_user_id);
CREATE INDEX IF NOT EXISTS idx_payments_order ON public.payments(order_id);
CREATE INDEX IF NOT EXISTS idx_enquiries_auth_user ON public.enquiries(auth_user_id);

-- =============================================================================
-- Updated-At Triggers
-- =============================================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'admin_users', 'customers', 'categories', 'products', 'projects',
    'bookings', 'orders', 'delivery_details', 'payments', 'enquiries',
    'gallery_images', 'workshop_videos', 'site_settings'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END;
$$;

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) - ENABLED ON ALL TABLES
-- =============================================================================
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gallery_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workshop_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

-- Admin Users Policies (nobody can self-promote; only admins or self-read)
DROP POLICY IF EXISTS admin_users_self_or_admin_select ON public.admin_users;
CREATE POLICY admin_users_self_or_admin_select ON public.admin_users
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

-- Customers Policies (customers only read/write their own row; admins read all)
DROP POLICY IF EXISTS customers_owner_select ON public.customers;
CREATE POLICY customers_owner_select ON public.customers
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS customers_owner_insert ON public.customers;
CREATE POLICY customers_owner_insert ON public.customers
  FOR INSERT TO authenticated
  WITH CHECK (auth_user_id = auth.uid());

DROP POLICY IF EXISTS customers_owner_update ON public.customers;
CREATE POLICY customers_owner_update ON public.customers
  FOR UPDATE TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin())
  WITH CHECK (auth_user_id = auth.uid() OR public.is_admin());

-- Public Catalog Read Policies
DROP POLICY IF EXISTS categories_public_read ON public.categories;
CREATE POLICY categories_public_read ON public.categories
  FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS categories_admin_write ON public.categories;
CREATE POLICY categories_admin_write ON public.categories
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products
  FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS products_admin_write ON public.products;
CREATE POLICY products_admin_write ON public.products
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS projects_public_read ON public.projects;
CREATE POLICY projects_public_read ON public.projects
  FOR SELECT TO anon, authenticated USING (TRUE);

DROP POLICY IF EXISTS projects_admin_write ON public.projects;
CREATE POLICY projects_admin_write ON public.projects
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS gallery_public_read ON public.gallery_images;
CREATE POLICY gallery_public_read ON public.gallery_images
  FOR SELECT TO anon, authenticated
  USING (published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS gallery_admin_write ON public.gallery_images;
CREATE POLICY gallery_admin_write ON public.gallery_images
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS videos_public_read ON public.workshop_videos;
CREATE POLICY videos_public_read ON public.workshop_videos
  FOR SELECT TO anon, authenticated
  USING (published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS videos_admin_write ON public.workshop_videos;
CREATE POLICY videos_admin_write ON public.workshop_videos
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS site_settings_public_read ON public.site_settings;
CREATE POLICY site_settings_public_read ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (key <> 'adminPasswordHash');

DROP POLICY IF EXISTS site_settings_admin_write ON public.site_settings;
CREATE POLICY site_settings_admin_write ON public.site_settings
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Bookings Policies (customers view ONLY their own bookings; admins manage all)
DROP POLICY IF EXISTS bookings_owner_or_admin_select ON public.bookings;
CREATE POLICY bookings_owner_or_admin_select ON public.bookings
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS bookings_insert_policy ON public.bookings;
CREATE POLICY bookings_insert_policy ON public.bookings
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NULL AND auth_user_id IS NULL)
    OR auth_user_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS bookings_admin_update ON public.bookings;
CREATE POLICY bookings_admin_update ON public.bookings
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS bookings_admin_delete ON public.bookings;
CREATE POLICY bookings_admin_delete ON public.bookings
  FOR DELETE TO authenticated USING (public.is_admin());

-- Orders Policies (customers view ONLY their own orders; admins manage all)
DROP POLICY IF EXISTS orders_owner_or_admin_select ON public.orders;
CREATE POLICY orders_owner_or_admin_select ON public.orders
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS orders_insert_policy ON public.orders;
CREATE POLICY orders_insert_policy ON public.orders
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NULL AND auth_user_id IS NULL)
    OR auth_user_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS orders_admin_update ON public.orders;
CREATE POLICY orders_admin_update ON public.orders
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS orders_admin_delete ON public.orders;
CREATE POLICY orders_admin_delete ON public.orders
  FOR DELETE TO authenticated USING (public.is_admin());

-- Order Items Policies
DROP POLICY IF EXISTS order_items_owner_or_admin_select ON public.order_items;
CREATE POLICY order_items_owner_or_admin_select ON public.order_items
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id AND o.auth_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS order_items_insert_policy ON public.order_items;
CREATE POLICY order_items_insert_policy ON public.order_items
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND ((auth.uid() IS NULL AND o.auth_user_id IS NULL) OR o.auth_user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS order_items_admin_write ON public.order_items;
CREATE POLICY order_items_admin_write ON public.order_items
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS order_items_admin_delete ON public.order_items;
CREATE POLICY order_items_admin_delete ON public.order_items
  FOR DELETE TO authenticated USING (public.is_admin());

-- Delivery Details Policies (customers view ONLY their own deliveries; admins manage all)
DROP POLICY IF EXISTS delivery_owner_or_admin_select ON public.delivery_details;
CREATE POLICY delivery_owner_or_admin_select ON public.delivery_details
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS delivery_insert_policy ON public.delivery_details;
CREATE POLICY delivery_insert_policy ON public.delivery_details
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NULL AND auth_user_id IS NULL)
    OR auth_user_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS delivery_admin_update ON public.delivery_details;
CREATE POLICY delivery_admin_update ON public.delivery_details
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS delivery_admin_delete ON public.delivery_details;
CREATE POLICY delivery_admin_delete ON public.delivery_details
  FOR DELETE TO authenticated USING (public.is_admin());

-- Payments Policies
DROP POLICY IF EXISTS payments_owner_or_admin_select ON public.payments;
CREATE POLICY payments_owner_or_admin_select ON public.payments
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS payments_insert_policy ON public.payments;
CREATE POLICY payments_insert_policy ON public.payments
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NULL AND auth_user_id IS NULL)
    OR auth_user_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS payments_admin_update ON public.payments;
CREATE POLICY payments_admin_update ON public.payments
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Enquiries Policies
DROP POLICY IF EXISTS enquiries_owner_or_admin_select ON public.enquiries;
CREATE POLICY enquiries_owner_or_admin_select ON public.enquiries
  FOR SELECT TO authenticated
  USING (auth_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS enquiries_insert_policy ON public.enquiries;
CREATE POLICY enquiries_insert_policy ON public.enquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    (auth.uid() IS NULL AND auth_user_id IS NULL)
    OR auth_user_id = auth.uid()
    OR public.is_admin()
  );

DROP POLICY IF EXISTS enquiries_admin_update ON public.enquiries;
CREATE POLICY enquiries_admin_update ON public.enquiries
  FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- =============================================================================
-- Secure Public Tracking RPCs (requires exact code + phone match; never leaks list)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.track_order_by_number(
  p_order_number TEXT,
  p_phone TEXT
)
RETURNS TABLE (
  order_number TEXT,
  order_status TEXT,
  payment_method TEXT,
  payment_status TEXT,
  total_inr INTEGER,
  created_at TIMESTAMPTZ,
  delivery_status TEXT,
  expected_delivery_date DATE,
  tracking_number TEXT,
  carrier_or_driver TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.order_number,
    o.order_status,
    o.payment_method,
    o.payment_status,
    o.total_inr,
    o.created_at,
    COALESCE(d.delivery_status, o.order_status) AS delivery_status,
    d.expected_delivery_date,
    COALESCE(d.tracking_number, '') AS tracking_number,
    COALESCE(d.carrier_or_driver, '') AS carrier_or_driver
  FROM public.orders o
  LEFT JOIN public.delivery_details d ON d.order_id = o.id
  WHERE UPPER(o.order_number) = UPPER(TRIM(p_order_number))
    AND RIGHT(REGEXP_REPLACE(o.customer_phone, '\D', '', 'g'), 10)
      = RIGHT(REGEXP_REPLACE(p_phone, '\D', '', 'g'), 10)
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.track_booking_by_code(
  p_booking_code TEXT,
  p_phone TEXT
)
RETURNS TABLE (
  booking_code TEXT,
  product_name TEXT,
  dimensions TEXT,
  material TEXT,
  quantity INTEGER,
  estimated_price_inr INTEGER,
  booking_status TEXT,
  created_at TIMESTAMPTZ,
  delivery_status TEXT,
  expected_delivery_date DATE,
  tracking_number TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    b.booking_code,
    b.product_name,
    b.dimensions,
    b.material,
    b.quantity,
    b.estimated_price_inr,
    b.booking_status,
    b.created_at,
    COALESCE(d.delivery_status, b.booking_status) AS delivery_status,
    d.expected_delivery_date,
    COALESCE(d.tracking_number, '') AS tracking_number
  FROM public.bookings b
  LEFT JOIN public.delivery_details d ON d.booking_id = b.id
  WHERE UPPER(b.booking_code) = UPPER(TRIM(p_booking_code))
    AND RIGHT(REGEXP_REPLACE(b.customer_phone, '\D', '', 'g'), 10)
      = RIGHT(REGEXP_REPLACE(p_phone, '\D', '', 'g'), 10)
  LIMIT 1;
$$;

-- =============================================================================
-- TO GRANT ADMIN ACCESS TO THE WORKSHOP OWNER:
-- 1. Create/register the owner account in Supabase Auth (or on the website Login page).
-- 2. Run this SQL replacing the email with the owner's Supabase Auth email:
--
-- INSERT INTO public.admin_users (auth_user_id, email, full_name, role, is_active)
-- SELECT id, email, COALESCE(raw_user_meta_data->>'full_name', 'RAZA FABRICATION Owner'), 'ADMIN', TRUE
-- FROM auth.users
-- WHERE email = 'owner@example.com'
-- ON CONFLICT (email) DO UPDATE SET auth_user_id = EXCLUDED.auth_user_id, is_active = TRUE;
-- =============================================================================
