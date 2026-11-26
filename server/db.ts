import fs from 'fs';
import os from 'os';
import path from 'path';

export interface DbRunResult {
  changes: number | bigint;
  lastInsertRowid: number | bigint;
}

export interface DbStatement {
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
  run(...params: unknown[]): DbRunResult;
}

export interface DbAdapter {
  pragma(statement: string): void;
  exec(sql: string): void;
  prepare(sql: string): DbStatement;
  transaction<T extends (...args: never[]) => unknown>(fn: T): T;
}

const isServerlessRuntime = Boolean(
  process.env.NETLIFY ||
    process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT
);

const dataDir = isServerlessRuntime
  ? path.join(os.tmpdir(), 'raza_fabrication_data')
  : path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'raza_fabrication.db');

function normalizeSqlParams(params: unknown[]): unknown[] {
  return params.map((p) => {
    if (p === undefined) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    return p;
  });
}

function toPlainRow(row: unknown): unknown {
  if (row && typeof row === 'object') {
    return { ...(row as Record<string, unknown>) };
  }
  return row;
}

let sqliteAvailable = false;

function createDbAdapter(sqliteFilePath: string): DbAdapter {
  type RawStatement = {
    get(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
    run(...params: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
  };
  type RawDatabase = {
    exec(sql: string): void;
    prepare(sql: string): RawStatement;
  };
  type BuiltinSqliteModule = {
    DatabaseSync?: new (filePath: string) => RawDatabase;
  };

  try {
    const getBuiltin = (
      process as unknown as {
        getBuiltinModule?: (id: string) => BuiltinSqliteModule | undefined;
      }
    ).getBuiltinModule;
    const sqliteModule = getBuiltin?.('node:sqlite');
    if (sqliteModule?.DatabaseSync) {
      const raw = new sqliteModule.DatabaseSync(sqliteFilePath);
      sqliteAvailable = true;
      return {
        pragma(statement: string) {
          raw.exec(`PRAGMA ${statement};`);
        },
        exec(sql: string) {
          raw.exec(sql);
        },
        prepare(sql: string): DbStatement {
          const stmt = raw.prepare(sql);
          return {
            get(...params: unknown[]) {
              return toPlainRow(stmt.get(...normalizeSqlParams(params)));
            },
            all(...params: unknown[]) {
              return stmt.all(...normalizeSqlParams(params)).map(toPlainRow);
            },
            run(...params: unknown[]) {
              return stmt.run(...normalizeSqlParams(params));
            },
          };
        },
        transaction<T extends (...args: never[]) => unknown>(fn: T): T {
          return ((...args: never[]) => {
            raw.exec('BEGIN');
            try {
              const result = fn(...args);
              raw.exec('COMMIT');
              return result;
            } catch (err) {
              try {
                raw.exec('ROLLBACK');
              } catch {
                // ignore rollback failure if already rolled back
              }
              throw err;
            }
          }) as T;
        },
      };
    }
  } catch (err) {
    console.warn(
      'SQLite fallback disabled (node:sqlite unavailable); running in Supabase-only mode:',
      err instanceof Error ? err.message : err
    );
  }

  return {
    pragma() {},
    exec() {},
    prepare(): DbStatement {
      return {
        get: () => undefined,
        all: () => [],
        run: () => ({ changes: 0, lastInsertRowid: 0 }),
      };
    },
    transaction<T extends (...args: never[]) => unknown>(fn: T): T {
      return fn;
    },
  };
}

export const db = createDbAdapter(dbPath);
export const isSqliteAvailable = sqliteAvailable;

if (isSqliteAvailable) {
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
}

function migrateOrdersWorkflowIfNeeded(): void {
  const tbl = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'orders'`)
    .get() as { sql?: string } | undefined;

  if (!tbl?.sql || tbl.sql.includes("'In Progress'")) {
    return;
  }

  db.pragma('foreign_keys = OFF');
  db.exec(`
    BEGIN TRANSACTION;
    CREATE TABLE orders_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      auth_user_id TEXT DEFAULT '',
      booking_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT DEFAULT '',
      delivery_address TEXT NOT NULL,
      city TEXT NOT NULL,
      pincode TEXT NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('COD', 'RAZORPAY')),
      payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK(payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
      order_status TEXT NOT NULL DEFAULT 'Pending' CHECK(order_status IN ('Pending', 'Confirmed', 'In Progress', 'Completed', 'Dispatched', 'Delivered', 'Cancelled')),
      subtotal_inr INTEGER NOT NULL,
      delivery_inr INTEGER NOT NULL DEFAULT 0,
      total_inr INTEGER NOT NULL,
      razorpay_order_id TEXT DEFAULT '',
      razorpay_payment_id TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    INSERT INTO orders_new (
      id, order_number, user_id, customer_name, customer_phone, customer_email,
      delivery_address, city, pincode, payment_method, payment_status, order_status,
      subtotal_inr, delivery_inr, total_inr, razorpay_order_id, razorpay_payment_id, created_at
    )
    SELECT
      id, order_number, user_id, customer_name, customer_phone, customer_email,
      delivery_address, city, pincode, payment_method, payment_status,
      CASE order_status
        WHEN 'PLACED' THEN 'Pending'
        WHEN 'CONFIRMED' THEN 'Confirmed'
        WHEN 'FABRICATING' THEN 'In Progress'
        WHEN 'READY' THEN 'Completed'
        WHEN 'DELIVERED' THEN 'Delivered'
        WHEN 'CANCELLED' THEN 'Cancelled'
        ELSE 'Pending'
      END,
      subtotal_inr, delivery_inr, total_inr, razorpay_order_id, razorpay_payment_id, created_at
    FROM orders;

    DROP TABLE orders;
    ALTER TABLE orders_new RENAME TO orders;
    COMMIT;
  `);
  db.pragma('foreign_keys = ON');
}

export function initializeDatabase(): void {
  if (!isSqliteAvailable) {
    return;
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      auth_user_id TEXT DEFAULT '',
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      address TEXT DEFAULT '',
      city TEXT DEFAULT 'Sundargarh',
      pincode TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'CUSTOMER',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      collection_group TEXT NOT NULL CHECK(collection_group IN ('STEEL', 'IRON', 'ADDITIONAL')),
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      collection_group TEXT NOT NULL CHECK(collection_group IN ('STEEL', 'IRON', 'ADDITIONAL')),
      product_type TEXT NOT NULL,
      material TEXT NOT NULL,
      design_style TEXT NOT NULL,
      description TEXT NOT NULL,
      pricing_type TEXT NOT NULL DEFAULT 'QUOTE' CHECK(pricing_type IN ('FIXED', 'QUOTE')),
      price_inr INTEGER,
      customization_options TEXT NOT NULL DEFAULT '[]',
      image_url TEXT NOT NULL,
      gallery_urls TEXT NOT NULL DEFAULT '[]',
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_real_photo INTEGER NOT NULL DEFAULT 0,
      in_stock INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      location TEXT NOT NULL,
      category TEXT NOT NULL,
      material TEXT NOT NULL,
      description TEXT NOT NULL,
      image_url TEXT NOT NULL,
      is_real_photo INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_code TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      auth_user_id TEXT DEFAULT '',
      product_id INTEGER,
      product_name TEXT NOT NULL,
      dimensions TEXT DEFAULT '',
      material TEXT DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      estimated_price_inr INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT DEFAULT '',
      delivery_address TEXT NOT NULL,
      city TEXT DEFAULT 'Sundargarh',
      pincode TEXT DEFAULT '',
      booking_status TEXT NOT NULL DEFAULT 'Pending' CHECK(booking_status IN ('Pending', 'Confirmed', 'In Progress', 'Completed', 'Dispatched', 'Delivered', 'Cancelled')),
      preferred_date TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      auth_user_id TEXT DEFAULT '',
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT DEFAULT '',
      product_id INTEGER,
      product_name TEXT DEFAULT '',
      required_product TEXT NOT NULL,
      dimensions TEXT DEFAULT '',
      material_preference TEXT DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      reference_image_url TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      enquiry_type TEXT NOT NULL DEFAULT 'QUOTE' CHECK(enquiry_type IN ('QUOTE', 'CONTACT')),
      status TEXT NOT NULL DEFAULT 'NEW' CHECK(status IN ('NEW', 'CONTACTED', 'QUOTED', 'CLOSED')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      auth_user_id TEXT DEFAULT '',
      booking_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT DEFAULT '',
      delivery_address TEXT NOT NULL,
      city TEXT NOT NULL,
      pincode TEXT NOT NULL,
      payment_method TEXT NOT NULL CHECK(payment_method IN ('COD', 'RAZORPAY')),
      payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK(payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
      order_status TEXT NOT NULL DEFAULT 'Pending' CHECK(order_status IN ('Pending', 'Confirmed', 'In Progress', 'Completed', 'Dispatched', 'Delivered', 'Cancelled')),
      subtotal_inr INTEGER NOT NULL,
      delivery_inr INTEGER NOT NULL DEFAULT 0,
      total_inr INTEGER NOT NULL,
      razorpay_order_id TEXT DEFAULT '',
      razorpay_payment_id TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      image_url TEXT NOT NULL,
      dimensions TEXT DEFAULT '',
      unit_price_inr INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      selected_options TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS delivery_details (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      booking_id INTEGER,
      user_id INTEGER,
      auth_user_id TEXT DEFAULT '',
      recipient_name TEXT NOT NULL,
      recipient_phone TEXT NOT NULL,
      address_line TEXT NOT NULL,
      city TEXT DEFAULT 'Sundargarh',
      pincode TEXT DEFAULT '',
      expected_delivery_date TEXT DEFAULT '',
      actual_delivery_date TEXT DEFAULT '',
      delivery_status TEXT NOT NULL DEFAULT 'Pending' CHECK(delivery_status IN ('Pending', 'Confirmed', 'In Progress', 'Completed', 'Dispatched', 'Delivered', 'Cancelled')),
      tracking_number TEXT DEFAULT '',
      carrier_or_driver TEXT DEFAULT '',
      delivery_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER,
      booking_id INTEGER,
      user_id INTEGER,
      auth_user_id TEXT DEFAULT '',
      payment_method TEXT NOT NULL CHECK(payment_method IN ('COD', 'RAZORPAY', 'UPI', 'BANK_TRANSFER')),
      payment_status TEXT NOT NULL DEFAULT 'PENDING' CHECK(payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
      amount_inr INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'INR',
      razorpay_order_id TEXT DEFAULT '',
      razorpay_payment_id TEXT DEFAULT '',
      paid_at TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS gallery_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      media_url TEXT NOT NULL,
      storage_provider TEXT NOT NULL DEFAULT 'local',
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS workshop_videos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      media_url TEXT NOT NULL,
      thumbnail_url TEXT NOT NULL DEFAULT '',
      storage_provider TEXT NOT NULL DEFAULT 'local',
      published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  migrateOrdersWorkflowIfNeeded();
  ensureColumn('users', 'auth_user_id', "TEXT DEFAULT ''");
  ensureColumn('users', 'city', "TEXT DEFAULT 'Sundargarh'");
  ensureColumn('users', 'pincode', "TEXT DEFAULT ''");
  ensureColumn('enquiries', 'auth_user_id', "TEXT DEFAULT ''");
  ensureColumn('order_items', 'dimensions', "TEXT DEFAULT ''");

  seedInitialData();
}

function ensureColumn(table: string, column: string, colDef: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${colDef}`);
  }
}

function seedInitialData(): void {
  const defaultSettings: Record<string, string> = {
    businessName: 'RAZA FABRICATION',
    address: 'Rangadibba, Regent Market, District Sundargarh, Odisha, India',
    phone1: '8917446895',
    phone2: '8797174619',
    openingHours: '',
    instagramUrl: '',
    facebookUrl: '',
    additionalServicesSummary:
      'Custom steel and iron fabrication solutions beyond standard gates, grills, and swings — configurable directly by the workshop owner.',
    adminPasswordHash: '',
  };

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO site_settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(defaultSettings)) {
    insertSetting.run(key, value);
  }

  const categoryCount = db.prepare('SELECT COUNT(*) as count FROM categories').get() as {
    count: number;
  };
  if (categoryCount.count === 0) {
    const insertCategory = db.prepare(
      `INSERT INTO categories (slug, name, collection_group, description, image_url, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    insertCategory.run(
      'steel-swings',
      'Steel Swings & Jhulas',
      'STEEL',
      'Custom-built decorative outdoor and veranda steel swings featuring hand-bent scrollwork, canopy tops, and heavy-duty suspension chains.',
      '/assets/aistudio/IMG_0834.JPG_78b21c62.jpeg',
      1
    );
    insertCategory.run(
      'steel-gates',
      'Steel Main Gates',
      'STEEL',
      'Precision-welded stainless steel and matte black framed entrance gates fabricated to custom driveway widths and security specifications.',
      '/src/assets/images/product_steel_gate_1795503688455.jpg',
      2
    );
    insertCategory.run(
      'steel-railings',
      'Steel Railings & Balustrades',
      'STEEL',
      'Staircase, balcony, and terrace stainless steel railings built with brushed 202 or 304 grade steel pipes and solid anchor plates.',
      '/src/assets/images/product_steel_railing_1795503687035.jpg',
      3
    );
    insertCategory.run(
      'iron-gates',
      'Iron Driveway & Compound Gates',
      'IRON',
      'Heavy-duty mild steel and wrought iron compound gates with traditional spearhead pickets, hand-forged scrolls, and anti-rust primer finishes.',
      '/src/assets/images/product_iron_gate_1795503687973.jpg',
      4
    );
    insertCategory.run(
      'iron-grills',
      'Iron Window & Balcony Grills',
      'IRON',
      'Custom security window grills, ventilator frames, and balcony safety grilles fabricated from solid square bars and forged iron accents.',
      '/src/assets/images/product_iron_grill_1795503690074.jpg',
      5
    );
    insertCategory.run(
      'additional-fabrication',
      'Additional Custom Fabrication',
      'ADDITIONAL',
      'Configurable fabrication services including steel chairs, terrace sheds, staircase frames, rolling shutters, and made-to-order metalwork.',
      '/assets/aistudio/IMG_0835.JPG_f7b84c3a.jpeg',
      6
    );
  }

  const productCount = db.prepare('SELECT COUNT(*) as count FROM products').get() as {
    count: number;
  };
  if (productCount.count === 0) {
    const insertProduct = db.prepare(
      `INSERT INTO products (
        slug, name, category_slug, collection_group, product_type, material,
        design_style, description, pricing_type, price_inr, customization_options,
        image_url, gallery_urls, is_featured, is_real_photo, in_stock
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    insertProduct.run(
      'royal-canopy-steel-swing',
      'Decorative Canopy Steel Garden Swing',
      'steel-swings',
      'STEEL',
      'Swing',
      'Heavy-Gauge Steel Frame & Slatted Seat',
      'Ornate Canopy Valance & Scroll Arms',
      'Actual decorative steel garden swing crafted for courtyard and garden installations. Features a pitched canopy roof with decorative laser-cut valance trim, curved wrought-style side scroll panels, heavy-duty suspension chains, and a slatted steel bench.',
      'QUOTE',
      null,
      JSON.stringify([
        '2-Seater or 3-Seater Width',
        'White, Matte Black, or Metallic Finish',
        'Canopy Roof Valance Pattern',
        'Optional Cushioning Support',
      ]),
      '/assets/aistudio/IMG_0834.JPG_78b21c62.jpeg',
      JSON.stringify([
        '/assets/aistudio/IMG_0834.JPG_78b21c62.jpeg',
        '/assets/aistudio/IMG_0836.JPG_81841b33.jpeg',
      ]),
      1,
      1,
      1
    );

    insertProduct.run(
      'heritage-a-frame-canopy-swing',
      'Heritage Scrollwork Canopy Steel Swing',
      'steel-swings',
      'STEEL',
      'Swing',
      'Powder-Coated Steel & Welded Scroll Frame',
      'Twin A-Frame with Decorative Canopy',
      'Full-height decorative steel swing photographed on-site. Built with twin A-frame uprights, hand-formed scroll brackets at every corner joint, protective weather-resistant coating, and balanced dual-chain suspension for smooth swinging motion.',
      'QUOTE',
      null,
      JSON.stringify([
        'Custom Canopy Pitch & Trim',
        'Powder Coat Color Choice',
        '2-Seater / 3-Seater / Family Size',
        'Heavy-Duty Bearing Hook Upgrade',
      ]),
      '/assets/aistudio/IMG_0836.JPG_81841b33.jpeg',
      JSON.stringify([
        '/assets/aistudio/IMG_0836.JPG_81841b33.jpeg',
        '/assets/aistudio/IMG_0834.JPG_78b21c62.jpeg',
      ]),
      1,
      1,
      1
    );

    insertProduct.run(
      'workshop-a-frame-steel-swing',
      'Heavy-Duty A-Frame Steel Swing (Workshop Build)',
      'steel-swings',
      'STEEL',
      'Swing',
      'Heavy Structural Steel Tube & Forged Scrolls',
      'Open A-Frame Slatted Swing',
      'Photographed directly on our workshop floor during fabrication. Constructed from thick-wall square steel sections with hand-bent floral side scrollwork, reinforced cross-bracing, and welded link chains for long-term outdoor durability.',
      'QUOTE',
      null,
      JSON.stringify([
        'Raw Primer or Final Paint Finish',
        'Custom Seat Depth & Width',
        'Optional Canopy Roof Attachment',
        'Site Installation in Sundargarh',
      ]),
      '/assets/aistudio/IMG_0835.JPG_f7b84c3a.jpeg',
      JSON.stringify(['/assets/aistudio/IMG_0835.JPG_f7b84c3a.jpeg']),
      1,
      1,
      1
    );

    insertProduct.run(
      'brushed-steel-brass-main-gate',
      'Brushed Steel & Brass-Tone Main Gate',
      'steel-gates',
      'STEEL',
      'Gate',
      'Stainless Steel 304 & Matte Black Frame',
      'Contemporary Horizontal Slats',
      'Modern architectural double-leaf main entrance gate combining brushed stainless steel horizontal slats, matte black structural outer framing, and golden accent inlays. Representative design customizable to your pillar-to-pillar opening.',
      'QUOTE',
      null,
      JSON.stringify([
        'Stainless Steel 202 or 304 Grade',
        'Custom Width & Height',
        'Swing or Sliding Track Mechanism',
        'Wicket Pedestrian Door Integration',
      ]),
      '/src/assets/images/product_steel_gate_1795503688455.jpg',
      JSON.stringify(['/src/assets/images/product_steel_gate_1795503688455.jpg']),
      1,
      0,
      1
    );

    insertProduct.run(
      'stainless-steel-balcony-railing',
      'Architectural Stainless Steel Railing',
      'steel-railings',
      'STEEL',
      'Railing',
      'Brushed Stainless Steel 304',
      'Multi-Rail Horizontal Balustrade',
      'Clean-lined stainless steel railing system for staircases, balconies, and open terraces. Built with heavy square vertical stanchions, seamless welded joints, and polished or satin-brushed handrail finishes.',
      'QUOTE',
      null,
      JSON.stringify([
        'Mirror Polish or Matte Brushed Finish',
        'Running Foot Custom Measurement',
        'Staircase Slope or Flat Balcony Fit',
        'Optional Toughened Glass Clamps',
      ]),
      '/src/assets/images/product_steel_railing_1795503687035.jpg',
      JSON.stringify(['/src/assets/images/product_steel_railing_1795503687035.jpg']),
      0,
      0,
      1
    );

    insertProduct.run(
      'wrought-iron-heritage-driveway-gate',
      'Forged Wrought Iron Driveway Gate',
      'iron-gates',
      'IRON',
      'Gate',
      'Heavy Mild Steel & Solid Wrought Iron',
      'Classical Spear & Scrollwork',
      'High-security double compound gate crafted from solid mild steel verticals, hand-forged lower and upper scroll medallions, and spearhead finials finished in matte black with antique gold highlights.',
      'QUOTE',
      null,
      JSON.stringify([
        'Solid Bar Thickness (12mm / 16mm / 20mm)',
        'Matte Black or Charcoal Metallic Paint',
        'Gold / Bronze Finial Detailing',
        'Heavy Hinges & Padlock Latch Plate',
      ]),
      '/src/assets/images/product_iron_gate_1795503687973.jpg',
      JSON.stringify(['/src/assets/images/product_iron_gate_1795503687973.jpg']),
      1,
      0,
      1
    );

    insertProduct.run(
      'wrought-iron-security-window-grill',
      'Custom Wrought Iron Window Security Grill',
      'iron-grills',
      'IRON',
      'Grill',
      'Solid Mild Steel Square Bar',
      'Geometric Frame & Forged Side Scrolls',
      'Made-to-measure window security grill combining rigid vertical security bars with hand-bent border scrollwork and heavy-duty wall-anchor lugs. Finished with zinc-rich anti-corrosion primer and exterior enamel.',
      'QUOTE',
      null,
      JSON.stringify([
        'Exact Window Width x Height',
        '10mm or 12mm Solid Square Bar',
        'Box Projection or Flush Mount',
        'Red Oxide + Matte Black Finish',
      ]),
      '/src/assets/images/product_iron_grill_1795503690074.jpg',
      JSON.stringify(['/src/assets/images/product_iron_grill_1795503690074.jpg']),
      0,
      0,
      1
    );
  }

  const projectCount = db.prepare('SELECT COUNT(*) as count FROM projects').get() as {
    count: number;
  };
  if (projectCount.count === 0) {
    const insertProject = db.prepare(
      `INSERT INTO projects (title, location, category, material, description, image_url, is_real_photo)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    insertProject.run(
      'Custom A-Frame Steel Swing Fabrication',
      'RAZA FABRICATION Workshop, Sundargarh',
      'Steel Swings',
      'Heavy Structural Steel & Hand-Bent Scrolls',
      'In-shop fabrication of a custom A-frame garden swing featuring welded scroll armrests, balanced chain suspension, and slatted steel seating prior to finishing.',
      '/assets/aistudio/IMG_0835.JPG_f7b84c3a.jpeg',
      1
    );
    insertProject.run(
      'Canopy Garden Swing — Completed Installation',
      'Sundargarh District, Odisha',
      'Steel Swings',
      'Powder-Coated Steel & Laser-Cut Valance',
      'Delivered and installed outdoor canopy steel swing with decorative roof trim, scrolled side bracing, and weather-resistant finish.',
      '/assets/aistudio/IMG_0834.JPG_78b21c62.jpeg',
      1
    );
    insertProject.run(
      'Ornamental Canopy Steel Jhula',
      'Sundargarh District, Odisha',
      'Steel Swings',
      'Mild & Stainless Steel Composite',
      'Custom residential courtyard steel swing showcasing precision overhead valance detailing and smooth twin-chain seating.',
      '/assets/aistudio/IMG_0836.JPG_81841b33.jpeg',
      1
    );
  }

  const galleryCount = db.prepare('SELECT COUNT(*) as count FROM gallery_images').get() as {
    count: number;
  };
  if (galleryCount.count === 0) {
    const insertGallery = db.prepare(
      `INSERT INTO gallery_images (title, description, category, media_url, storage_provider, published)
       VALUES (?, ?, ?, ?, 'seed', 1)`
    );
    insertGallery.run(
      'Decorative Canopy Steel Garden Swing',
      'Completed outdoor steel swing with ornate canopy valance, hand-bent side scrollwork, and heavy-duty suspension chains.',
      'Steel Swings / Jhula',
      '/assets/aistudio/IMG_0834.JPG_78b21c62.jpeg'
    );
    insertGallery.run(
      'Heritage A-Frame Steel Swing Canopy',
      'Evening garden installation showing twin A-frame uprights, decorative roof trim, and curved scroll brackets.',
      'Steel Swings / Jhula',
      '/assets/aistudio/IMG_0836.JPG_81841b33.jpeg'
    );
    insertGallery.run(
      'A-Frame Steel Swing in Workshop Fabrication',
      'Raw heavy-gauge steel A-frame swing on the workshop floor during scroll welding and assembly.',
      'Steel Swings / Jhula',
      '/assets/aistudio/IMG_0835.JPG_f7b84c3a.jpeg'
    );
    insertGallery.run(
      'RAZA FABRICATION Workshop Entrance & Gate Build',
      'Shop entrance at Rangadibba, Regent Market, Sundargarh with fabricated steel gate outside.',
      'Other Fabrication Work',
      '/assets/aistudio/WhatsApp_Image_2026-11-24_at_12.15.16_f3ba0c8f.jpeg'
    );
  }

  const batch2Flag = db
    .prepare("SELECT value FROM site_settings WHERE key = 'galleryBatch2Seeded'")
    .get() as { value: string } | undefined;

  if (!batch2Flag || batch2Flag.value !== '1') {
    const checkByUrl = db.prepare('SELECT id FROM gallery_images WHERE media_url = ?');
    const insertGallerySeed = db.prepare(
      `INSERT INTO gallery_images (title, description, category, media_url, storage_provider, published)
       VALUES (?, ?, ?, ?, 'seed', 1)`
    );

    const newRealPhotos: {
      title: string;
      description: string;
      category: string;
      mediaUrl: string;
    }[] = [
      {
        title: 'Stainless Steel & Wood-Slatted Main Driveway Gate',
        description:
          'Triple-panel stainless steel main gate combining brushed steel frames, warm wood-finish horizontal slats, laser-cut floral scrollwork, and curved pull handles.',
        category: 'Steel Gates',
        mediaUrl: '/assets/aistudio/IMG_5846.JPG_f2475291.jpeg',
      },
      {
        title: 'Arched Wrought Iron & Gold Scrollwork Main Gate',
        description:
          'Heavy arched double-leaf compound gate fabricated in matte black mild steel with hand-forged ornamental scrolls and gold border detailing.',
        category: 'Iron Gates',
        mediaUrl: '/assets/aistudio/IMG_5832.JPG_a1f72470.jpeg',
      },
      {
        title: 'Matte Black Steel & Wood-Grain Entrance Door Gate',
        description:
          'Modern security entrance door framed in matte black steel with CNC Greek-key gold upper and lower panels, vertical timber-tone slats, and heavy brass pull handle.',
        category: 'Iron Gates',
        mediaUrl: '/assets/aistudio/IMG_5837.JPG_ca8eba0e.jpeg',
      },
      {
        title: 'CNC Laser-Cut Black & Gold Staircase Railing',
        description:
          'Custom indoor staircase railing featuring intricate geometric jaali panels, medallion inlays, and Greek-key gold accents on a matte black steel frame.',
        category: 'Railings',
        mediaUrl: '/assets/aistudio/IMG_5833.JPG_23470905.jpeg',
      },
      {
        title: 'Ornamental CNC Scrollwork Balcony Railing',
        description:
          'Exterior balcony railing fabricated from heavy-gauge steel framing with precision CNC-cut floral center pattern and geometric border trim.',
        category: 'Railings',
        mediaUrl: '/assets/aistudio/IMG_5834.JPG_3818e7d3.jpeg',
      },
      {
        title: 'Modern Square-Tube Steel Jhula with Cushion Seat',
        description:
          'Contemporary indoor and veranda steel swing photographed in our workshop, built with white powder-coated square tubing and tan cushioned seating.',
        category: 'Steel Swings / Jhula',
        mediaUrl: '/assets/aistudio/IMG_5842.JPG_05b91451.jpeg',
      },
      {
        title: 'Kerala-Style Metal Truss Roof Shed & Boundary Railing',
        description:
          'Completed residential terrace roofing structure with dark corrugated metal sheets, truss support column, and matching steel compound boundary railing.',
        category: 'Other Fabrication Work',
        mediaUrl: '/assets/aistudio/IMG_5848.JPG_7ea43f77.jpeg',
      },
      {
        title: 'Full-Span Terrace Metal Roofing Shed (Aerial View)',
        description:
          'Overhead view of custom-engineered grey trapezoidal metal terrace roof shed and porch canopy protecting the upper slab.',
        category: 'Other Fabrication Work',
        mediaUrl: '/assets/aistudio/IMG_5849.JPG_27b1fe3b.jpeg',
      },
      {
        title: 'Red Kerala Tile-Profile Steel Roof Truss Installation',
        description:
          'Multi-tier pitched roof shed crafted with red tile-profile steel roofing sheets, decorative white eave trim, and ventilated dormer gables.',
        category: 'Other Fabrication Work',
        mediaUrl: '/assets/aistudio/IMG_5836.JPG_2050227a.jpeg',
      },
      {
        title: 'Arched Wrought Scrollwork Polycarbonate Pergola Canopy',
        description:
          'On-site fabrication of a full-corridor arched steel and scroll-iron pergola walkway topped with translucent polycarbonate roofing sheets.',
        category: 'Other Fabrication Work',
        mediaUrl: '/assets/aistudio/IMG_5839.JPG_3748a20c.jpeg',
      },
      {
        title: 'Heavy Structural Steel Overhead Water Tank Tower',
        description:
          'Cross-braced square-tube structural steel water tank stand with bolted base plates, welded on-site for long-term load stability.',
        category: 'Other Fabrication Work',
        mediaUrl: '/assets/aistudio/IMG_5838.JPG_5dfca11e.jpeg',
      },
      {
        title: 'Structural Steel Terrace Deck, Canopy & Compound Gate',
        description:
          'Custom structural I-beam terrace platform with twin cantilevered metal roof canopies, perimeter safety railing, and full-height steel compound gate.',
        category: 'Other Fabrication Work',
        mediaUrl: '/assets/aistudio/IMG_5845.JPG_55802afc.jpeg',
      },
    ];

    for (const item of newRealPhotos) {
      const exists = checkByUrl.get(item.mediaUrl);
      if (!exists) {
        insertGallerySeed.run(item.title, item.description, item.category, item.mediaUrl);
      }
    }

    db.prepare(
      `INSERT INTO site_settings (key, value) VALUES ('galleryBatch2Seeded', '1')
       ON CONFLICT(key) DO UPDATE SET value = '1'`
    ).run();
  }

  const videoBatch1Flag = db
    .prepare("SELECT value FROM site_settings WHERE key = 'videoBatch1Seeded'")
    .get() as { value: string } | undefined;

  if (!videoBatch1Flag || videoBatch1Flag.value !== '1') {
    const checkVideoByUrl = db.prepare('SELECT id FROM workshop_videos WHERE media_url = ?');
    const insertVideoSeed = db.prepare(
      `INSERT INTO workshop_videos (title, description, category, media_url, thumbnail_url, storage_provider, published)
       VALUES (?, ?, ?, ?, ?, 'seed', 1)`
    );

    const realWorkshopVideos: {
      title: string;
      description: string;
      category: string;
      mediaUrl: string;
      thumbnailUrl: string;
    }[] = [
      {
        title: 'Stainless Steel & Wood-Slatted Floral Gate Walkthrough',
        description:
          'Close-up workshop inspection of a brushed stainless steel main gate featuring laser-cut floral scrollwork, wood-grain horizontal slats, and mirror-finished curved handles.',
        category: 'Steel Gate Manufacturing',
        mediaUrl: '/assets/aistudio/IMG_5854_49634484.MP4',
        thumbnailUrl: '/assets/video-thumbs/IMG_5854_49634484.jpg',
      },
      {
        title: 'Polished Stainless Steel A-Frame Jhula Live Test at Workshop',
        description:
          'Live demonstration outside the RAZA FABRICATION workshop testing our polished stainless steel A-frame jhula with cushioned seating and dual suspension chains.',
        category: 'Steel Swing/Jhula Manufacturing',
        mediaUrl: '/assets/aistudio/IMG_5855_24ee0bb1.MP4',
        thumbnailUrl: '/assets/video-thumbs/IMG_5855_24ee0bb1.jpg',
      },
      {
        title: 'Modern White Square-Tube Steel Jhula in Workshop',
        description:
          'Finished contemporary white powder-coated steel swing inside our fabrication shop built with heavy square framing and tan cushioned seating.',
        category: 'Steel Swing/Jhula Manufacturing',
        mediaUrl: '/assets/aistudio/IMG_5852_ef115a74.MP4',
        thumbnailUrl: '/assets/video-thumbs/IMG_5852_ef115a74.jpg',
      },
      {
        title: 'RAZA FABRICATION Overhead Pipe Frame & Truss Fabrication',
        description:
          'On-site overhead steel pipe framing, alignment, and structural fabrication work recorded by our workshop team.',
        category: 'Welding Process',
        mediaUrl: '/assets/aistudio/IMG_5850_936b9919.MP4',
        thumbnailUrl: '/assets/video-thumbs/IMG_5850_936b9919.jpg',
      },
      {
        title: 'Completed Red Kerala Tile-Profile Roof Truss Installation',
        description:
          'Finished multi-tier red steel roofing shed with decorative white fascia trim and custom dormer vents installed on-site.',
        category: 'Painting and Final Product Finishing',
        mediaUrl: '/assets/aistudio/IMG_5851_7d2d837c.MP4',
        thumbnailUrl: '/assets/video-thumbs/IMG_5851_7d2d837c.jpg',
      },
      {
        title: 'Completed Grey Metal Roof Shed & Steel Boundary Railing',
        description:
          'Walkthrough of a completed terrace corrugated steel roofing structure paired with matching painted compound boundary railing.',
        category: 'Painting and Final Product Finishing',
        mediaUrl: '/assets/aistudio/IMG_5853_d1728cd0.MP4',
        thumbnailUrl: '/assets/video-thumbs/IMG_5853_d1728cd0.jpg',
      },
    ];

    for (const vid of realWorkshopVideos) {
      const exists = checkVideoByUrl.get(vid.mediaUrl);
      if (!exists) {
        insertVideoSeed.run(
          vid.title,
          vid.description,
          vid.category,
          vid.mediaUrl,
          vid.thumbnailUrl
        );
      }
    }

    db.prepare(
      `INSERT INTO site_settings (key, value) VALUES ('videoBatch1Seeded', '1')
       ON CONFLICT(key) DO UPDATE SET value = '1'`
    ).run();
  }
}
