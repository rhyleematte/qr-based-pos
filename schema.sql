-- Categories table
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID REFERENCES auth.users DEFAULT auth.uid(),
    name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Menu items table
CREATE TABLE IF NOT EXISTS menu_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID REFERENCES auth.users DEFAULT auth.uid(),
    category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    image_url TEXT,
    is_available BOOLEAN DEFAULT true,
    is_combo BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Combo items relation (bundling items together)
CREATE TABLE IF NOT EXISTS menu_item_combos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    parent_item_id UUID REFERENCES menu_items(id) ON DELETE CASCADE,
    child_item_id UUID REFERENCES menu_items(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Tables in the restaurant
CREATE TABLE IF NOT EXISTS restaurant_tables (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID REFERENCES auth.users DEFAULT auth.uid(),
    table_number TEXT NOT NULL,
    qr_code_id TEXT UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(seller_id, table_number)
);

-- Orders table
CREATE TABLE IF NOT EXISTS orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID REFERENCES auth.users,
    table_id UUID REFERENCES restaurant_tables(id) ON DELETE SET NULL,
    customer_name TEXT,
    total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'cash', -- cash, online
    payment_status TEXT NOT NULL DEFAULT 'pending', -- pending, paid
    status TEXT NOT NULL DEFAULT 'pending', -- pending, preparing, served, completed, cancelled
    order_number SERIAL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Order items table
CREATE TABLE IF NOT EXISTS order_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
    menu_item_id UUID REFERENCES menu_items(id) ON DELETE SET NULL,
    quantity INTEGER NOT NULL,
    price_at_time DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Cashiers table
CREATE TABLE IF NOT EXISTS cashiers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    seller_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    cashier_id TEXT NOT NULL,
    password TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(seller_id, cashier_id)
);

-- Add cashier tracking to orders
ALTER TABLE orders ADD COLUMN IF NOT EXISTS processed_by_cashier_id UUID REFERENCES cashiers(id);

-- Basic RLS Policies (Enable RLS on all tables)
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE cashiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_combos ENABLE ROW LEVEL SECURITY;

-- Allow public read for menu (filtered by seller via application logic or RLS)
DROP POLICY IF EXISTS "Allow public read for categories" ON categories;
CREATE POLICY "Allow public read for categories" ON categories FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public read for menu_items" ON menu_items;
CREATE POLICY "Allow public read for menu_items" ON menu_items FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public read for restaurant_tables" ON restaurant_tables;
CREATE POLICY "Allow public read for restaurant_tables" ON restaurant_tables FOR SELECT USING (true);

-- Allow sellers to manage their own data
DROP POLICY IF EXISTS "Sellers can manage their own categories" ON categories;
CREATE POLICY "Sellers can manage their own categories" ON categories 
    FOR ALL USING (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Sellers can manage their own menu items" ON menu_items;
CREATE POLICY "Sellers can manage their own menu items" ON menu_items 
    FOR ALL USING (auth.uid() = seller_id);

DROP POLICY IF EXISTS "Sellers can manage their own restaurant tables" ON restaurant_tables;
CREATE POLICY "Sellers can manage their own restaurant tables" ON restaurant_tables 
    FOR ALL USING (auth.uid() = seller_id);

-- Allow admins to manage their own cashiers
DROP POLICY IF EXISTS "Admins can manage own cashiers" ON cashiers;
CREATE POLICY "Admins can manage own cashiers" ON cashiers 
    FOR ALL USING (auth.uid() = seller_id);

-- Allow cashiers to read their own record (simulated via ID lookup in app)
DROP POLICY IF EXISTS "Cashiers can read own record" ON cashiers;
CREATE POLICY "Cashiers can read own record" ON cashiers FOR SELECT USING (true);

-- Allow public read for combos
DROP POLICY IF EXISTS "Allow public read for menu_item_combos" ON menu_item_combos;
CREATE POLICY "Allow public read for menu_item_combos" ON menu_item_combos FOR SELECT USING (true);

-- Allow sellers to manage their own combos
DROP POLICY IF EXISTS "Sellers can manage their own combos" ON menu_item_combos;
CREATE POLICY "Sellers can manage their own combos" ON menu_item_combos 
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM menu_items 
            WHERE menu_items.id = menu_item_combos.parent_item_id 
            AND menu_items.seller_id = auth.uid()
        )
    );

-- Allow public insert for orders (customers)
DROP POLICY IF EXISTS "Allow public insert for orders" ON orders;
CREATE POLICY "Allow public insert for orders" ON orders FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public insert for order_items" ON order_items;
CREATE POLICY "Allow public insert for order_items" ON order_items FOR INSERT WITH CHECK (true);

-- Profiles table for user roles and metadata
CREATE TABLE IF NOT EXISTS profiles (
    id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
    first_name TEXT,
    last_name TEXT,
    restaurant_name TEXT,
    role TEXT DEFAULT 'customer' CHECK (role IN ('admin', 'casher', 'seller', 'customer')),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for profiles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON profiles;
CREATE POLICY "Public profiles are viewable by everyone." ON profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can update own profile." ON profiles;
CREATE POLICY "Users can update own profile." ON profiles FOR UPDATE USING (auth.uid() = id);

-- Trigger to create profile on sign up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    f_name TEXT;
    l_name TEXT;
    r_name TEXT;
    full_n TEXT;
BEGIN
    -- Extract first/last name if provided separately
    f_name := new.raw_user_meta_data->>'first_name';
    l_name := new.raw_user_meta_data->>'last_name';
    r_name := new.raw_user_meta_data->>'restaurant_name';
    
    -- Fallback for Google OAuth which provides 'full_name'
    IF f_name IS NULL AND l_name IS NULL THEN
        full_n := new.raw_user_meta_data->>'full_name';
        IF full_n IS NOT NULL THEN
            f_name := split_part(full_n, ' ', 1);
            l_name := substring(full_n from position(' ' in full_n) + 1);
        END IF;
    END IF;

    INSERT INTO public.profiles (id, first_name, last_name, restaurant_name, role)
    VALUES (
        new.id, 
        f_name, 
        l_name, 
        r_name,
        COALESCE(new.raw_user_meta_data->>'role', 'customer')
    );
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- NOTE: To promote a specific user to seller manually, run the following SQL:
-- UPDATE public.profiles SET role = 'seller' WHERE id = (SELECT id FROM auth.users WHERE email = 'seller@example.com');
