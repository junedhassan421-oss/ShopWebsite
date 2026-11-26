import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import multer from 'multer';
import { db, initializeDatabase } from './server/db.ts';
import {
  AuthenticatedRequest,
  hashPassword,
  optionalAuth,
  requireAdmin,
  requireAuth,
  signAuthToken,
  verifyPassword,
} from './server/auth.ts';
import {
  getSupabaseAdminClient,
  getSupabasePublicClient,
  getSupabaseStatus,
  isSupabaseConfigured,
} from './server/supabase.ts';
import {
  ALLOWED_WORKFLOW_STATUSES,
  ensureSupabaseCustomer,
  formatSupabaseBooking,
  formatSupabaseDelivery,
  formatSupabaseOrder,
  formatSupabaseProduct,
  getActiveSupabaseClient,
  normalizeWorkflowStatus,
} from './server/supabaseRepo.ts';

initializeDatabase();

const isServerlessRuntime = Boolean(
  process.env.NETLIFY ||
    process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT
);

export const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '2mb' }));

const uploadsDir = isServerlessRuntime
  ? path.join(os.tmpdir(), 'raza_fabrication_uploads')
  : path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));
app.use('/assets', express.static(path.resolve(process.cwd(), 'public', 'assets')));

const allowedImageMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const allowedVideoMimes = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const mimeToExt: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = mimeToExt[file.mimetype] || '.jpg';
    cb(null, `rf_${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 }, // 8MB per image
  fileFilter: (_req, file, cb) => {
    if (!allowedImageMimes.has(file.mimetype)) {
      cb(new Error('Only JPG, PNG, and WebP images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

const uploadVideo = multer({
  storage,
  limits: { fileSize: 80 * 1024 * 1024 }, // 80MB per workshop video
  fileFilter: (_req, file, cb) => {
    if (!allowedVideoMimes.has(file.mimetype)) {
      cb(new Error('Only MP4, WebM, and MOV video files are allowed.'));
      return;
    }
    cb(null, true);
  },
});

async function uploadToCloudinaryIfConfigured(
  localFilePath: string,
  resourceType: 'image' | 'video' = 'image'
): Promise<string | null> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloudName || !apiKey || !apiSecret) return null;

  const resolvedPath = path.resolve(localFilePath);
  if (!resolvedPath.startsWith(uploadsDir + path.sep)) {
    throw new Error('Invalid upload path');
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder =
    resourceType === 'video' ? 'raza_fabrication/videos' : 'raza_fabrication/images';
  const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto
    .createHash('sha1')
    .update(signaturePayload)
    .digest('hex');

  const fileBuffer = fs.readFileSync(resolvedPath);
  const form = new FormData();
  form.append('file', new Blob([fileBuffer]), path.basename(resolvedPath));
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/upload`,
    {
      method: 'POST',
      body: form,
    }
  );
  if (!response.ok) return null;
  const result = (await response.json()) as { secure_url?: string };
  return result.secure_url || null;
}

function getSettingsMap(): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as {
    key: string;
    value: string;
  }[];
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

function getPublicSettings(overrides?: Record<string, string>): Record<string, string | boolean> {
  const map = { ...getSettingsMap(), ...(overrides || {}) };
  return {
    businessName: map.businessName || 'RAZA FABRICATION',
    address:
      map.address ||
      'Rangadibba, Regent Market, District Sundargarh, Odisha, India',
    phone1: map.phone1 || '8917446895',
    phone2: map.phone2 || '8797174619',
    openingHours: map.openingHours || '',
    instagramUrl: map.instagramUrl || '',
    facebookUrl: map.facebookUrl || '',
    additionalServicesSummary: map.additionalServicesSummary || '',
    razorpayConfigured: Boolean(
      process.env.RAZORPAY_KEY_ID?.trim() &&
        process.env.RAZORPAY_KEY_SECRET?.trim()
    ),
    cloudinaryConfigured: Boolean(
      process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
        process.env.CLOUDINARY_API_KEY?.trim() &&
        process.env.CLOUDINARY_API_SECRET?.trim()
    ),
  };
}

function sanitizeImageUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function formatProductRow(row: Record<string, unknown>) {
  let customizationOptions: string[] = [];
  let galleryUrls: string[] = [];
  try {
    customizationOptions = JSON.parse(
      String(row.customization_options || '[]')
    );
  } catch {
    customizationOptions = [];
  }
  try {
    galleryUrls = JSON.parse(String(row.gallery_urls || '[]'));
  } catch {
    galleryUrls = [];
  }
  return {
    id: Number(row.id),
    slug: String(row.slug),
    name: String(row.name),
    categorySlug: String(row.category_slug),
    collectionGroup: String(row.collection_group),
    productType: String(row.product_type),
    material: String(row.material),
    designStyle: String(row.design_style),
    description: String(row.description),
    pricingType: String(row.pricing_type) as 'FIXED' | 'QUOTE',
    priceInr: row.price_inr !== null ? Number(row.price_inr) : null,
    customizationOptions,
    imageUrl: String(row.image_url),
    galleryUrls,
    isFeatured: Boolean(row.is_featured),
    isRealPhoto: Boolean(row.is_real_photo),
    inStock: Boolean(row.in_stock),
    createdAt: String(row.created_at),
  };
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || `item-${Date.now()}`
  );
}

// ---------- SUPABASE HEALTH & PUBLIC CATALOG ----------

app.get('/api/supabase/health', async (req, res) => {
  const forceRefresh = req.query.refresh === '1';
  const status = await getSupabaseStatus(forceRefresh);
  res.json(status);
});

app.get('/api/bootstrap', async (_req, res) => {
  const supabaseStatus = await getSupabaseStatus();
  const { ready, client } = await getActiveSupabaseClient();

  if (ready && client) {
    try {
      const [
        settingsRes,
        categoriesRes,
        productsRes,
        projectsRes,
        galleryRes,
        videosRes,
      ] = await Promise.all([
        client.from('site_settings').select('key, value').neq('key', 'adminPasswordHash'),
        client.from('categories').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true }),
        client.from('products').select('*').order('is_featured', { ascending: false }).order('id', { ascending: true }),
        client.from('projects').select('*').order('id', { ascending: true }),
        client.from('gallery_images').select('*').eq('published', true).order('id', { ascending: false }),
        client.from('workshop_videos').select('*').eq('published', true).order('id', { ascending: false }),
      ]);

      const settingsMap: Record<string, string> = {};
      for (const row of settingsRes.data || []) {
        settingsMap[String(row.key)] = String(row.value);
      }

      if ((categoriesRes.data?.length || 0) > 0 || (productsRes.data?.length || 0) > 0) {
        res.json({
          settings: {
            ...getPublicSettings(settingsMap),
            supabaseConfigured: supabaseStatus.configured,
            supabaseTablesReady: supabaseStatus.tablesReady,
          },
          supabaseStatus,
          categories: (categoriesRes.data || []).map((c) => ({
            id: Number(c.id),
            slug: String(c.slug),
            name: String(c.name),
            collectionGroup: String(c.collection_group),
            description: String(c.description),
            imageUrl: String(c.image_url),
            sortOrder: Number(c.sort_order),
          })),
          products: (productsRes.data || []).map((p) => formatSupabaseProduct(p)),
          projects: (projectsRes.data || []).map((pr) => ({
            id: Number(pr.id),
            title: String(pr.title),
            location: String(pr.location),
            category: String(pr.category),
            material: String(pr.material),
            description: String(pr.description),
            imageUrl: String(pr.image_url),
            isRealPhoto: Boolean(pr.is_real_photo),
            createdAt: String(pr.created_at || ''),
          })),
          galleryImages: (galleryRes.data || []).map((g) => ({
            id: Number(g.id),
            title: String(g.title),
            description: String(g.description || ''),
            category: String(g.category),
            mediaUrl: String(g.media_url),
            storageProvider: String(g.storage_provider || 'seed'),
            published: Boolean(g.published),
            createdAt: String(g.created_at || ''),
          })),
          workshopVideos: (videosRes.data || []).map((v) => ({
            id: Number(v.id),
            title: String(v.title),
            description: String(v.description || ''),
            category: String(v.category),
            mediaUrl: String(v.media_url),
            thumbnailUrl: String(v.thumbnail_url || ''),
            storageProvider: String(v.storage_provider || 'seed'),
            published: Boolean(v.published),
            createdAt: String(v.created_at || ''),
          })),
        });
        return;
      }
    } catch {
      // Fall through cleanly to local SQLite seed if Supabase tables are empty
    }
  }

  const settings = {
    ...getPublicSettings(),
    supabaseConfigured: supabaseStatus.configured,
    supabaseTablesReady: supabaseStatus.tablesReady,
  };
  const categories = db
    .prepare(
      `SELECT id, slug, name, collection_group as collectionGroup, description, image_url as imageUrl, sort_order as sortOrder
       FROM categories ORDER BY sort_order ASC, id ASC`
    )
    .all();
  const rawProducts = db
    .prepare('SELECT * FROM products ORDER BY is_featured DESC, id ASC')
    .all() as Record<string, unknown>[];
  const products = rawProducts.map(formatProductRow);
  const projects = db
    .prepare(
      `SELECT id, title, location, category, material, description, image_url as imageUrl, is_real_photo as isRealPhoto, created_at as createdAt
       FROM projects ORDER BY id ASC`
    )
    .all();
  const galleryImages = (
    db
      .prepare(
        `SELECT id, title, description, category, media_url as mediaUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM gallery_images WHERE published = 1 ORDER BY id DESC`
      )
      .all() as Record<string, unknown>[]
  ).map((r) => ({ ...r, published: Boolean(r.published) }));
  const workshopVideos = (
    db
      .prepare(
        `SELECT id, title, description, category, media_url as mediaUrl, thumbnail_url as thumbnailUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM workshop_videos WHERE published = 1 ORDER BY id DESC`
      )
      .all() as Record<string, unknown>[]
  ).map((r) => ({ ...r, published: Boolean(r.published) }));

  res.json({
    settings,
    supabaseStatus,
    categories,
    products,
    projects,
    galleryImages,
    workshopVideos,
  });
});

app.get('/api/gallery', async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 24));
  const page = Math.max(1, Number(req.query.page) || 1);
  const offset = (page - 1) * limit;

  const { ready, client } = await getActiveSupabaseClient();
  if (ready && client) {
    let q = client
      .from('gallery_images')
      .select('*', { count: 'exact' })
      .eq('published', true)
      .order('id', { ascending: false })
      .range(offset, offset + limit - 1);
    if (category && category !== 'ALL') {
      q = q.eq('category', category);
    }
    const { data, count } = await q;
    if (data && data.length > 0) {
      res.json({
        images: data.map((r) => ({
          id: Number(r.id),
          title: String(r.title),
          description: String(r.description || ''),
          category: String(r.category),
          mediaUrl: String(r.media_url),
          storageProvider: String(r.storage_provider || 'seed'),
          published: Boolean(r.published),
          createdAt: String(r.created_at || ''),
        })),
        total: count || data.length,
        page,
        limit,
      });
      return;
    }
  }

  let where = 'WHERE published = 1';
  const params: unknown[] = [];
  if (category && category !== 'ALL') {
    where += ' AND category = ?';
    params.push(category);
  }

  const totalRow = db
    .prepare(`SELECT COUNT(*) as total FROM gallery_images ${where}`)
    .get(...params) as { total: number };

  const rows = db
    .prepare(
      `SELECT id, title, description, category, media_url as mediaUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM gallery_images ${where} ORDER BY id DESC LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset) as Record<string, unknown>[];

  res.json({
    images: rows.map((r) => ({ ...r, published: Boolean(r.published) })),
    total: totalRow.total,
    page,
    limit,
  });
});

app.get('/api/videos', async (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
  const { ready, client } = await getActiveSupabaseClient();
  if (ready && client) {
    let q = client
      .from('workshop_videos')
      .select('*')
      .eq('published', true)
      .order('id', { ascending: false });
    if (category && category !== 'ALL') {
      q = q.eq('category', category);
    }
    const { data } = await q;
    if (data && data.length > 0) {
      res.json({
        videos: data.map((r) => ({
          id: Number(r.id),
          title: String(r.title),
          description: String(r.description || ''),
          category: String(r.category),
          mediaUrl: String(r.media_url),
          thumbnailUrl: String(r.thumbnail_url || ''),
          storageProvider: String(r.storage_provider || 'seed'),
          published: Boolean(r.published),
          createdAt: String(r.created_at || ''),
        })),
      });
      return;
    }
  }

  let where = 'WHERE published = 1';
  const params: unknown[] = [];
  if (category && category !== 'ALL') {
    where += ' AND category = ?';
    params.push(category);
  }

  const rows = db
    .prepare(
      `SELECT id, title, description, category, media_url as mediaUrl, thumbnail_url as thumbnailUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM workshop_videos ${where} ORDER BY id DESC`
    )
    .all(...params) as Record<string, unknown>[];

  res.json({
    videos: rows.map((r) => ({ ...r, published: Boolean(r.published) })),
  });
});

app.get('/api/products', async (req, res) => {
  const { category, group, type, material, q } = req.query;

  const { ready, client } = await getActiveSupabaseClient();
  if (ready && client) {
    let query = client
      .from('products')
      .select('*')
      .order('is_featured', { ascending: false })
      .order('id', { ascending: true });
    if (typeof category === 'string' && category.trim()) {
      query = query.eq('category_slug', category.trim());
    }
    if (typeof group === 'string' && group.trim()) {
      query = query.eq('collection_group', group.trim().toUpperCase());
    }
    if (typeof type === 'string' && type.trim()) {
      query = query.eq('product_type', type.trim());
    }
    if (typeof material === 'string' && material.trim()) {
      query = query.ilike('material', `%${material.trim()}%`);
    }
    if (typeof q === 'string' && q.trim()) {
      const term = `%${q.trim()}%`;
      query = query.or(`name.ilike.${term},description.ilike.${term},material.ilike.${term}`);
    }
    const { data, error } = await query;
    if (!error && data && data.length > 0) {
      res.json({ products: data.map(formatSupabaseProduct) });
      return;
    }
  }

  let sql = 'SELECT * FROM products WHERE 1=1';
  const params: unknown[] = [];

  if (typeof category === 'string' && category.trim()) {
    sql += ' AND category_slug = ?';
    params.push(category.trim());
  }
  if (typeof group === 'string' && group.trim()) {
    sql += ' AND collection_group = ?';
    params.push(group.trim().toUpperCase());
  }
  if (typeof type === 'string' && type.trim()) {
    sql += ' AND product_type = ?';
    params.push(type.trim());
  }
  if (typeof material === 'string' && material.trim()) {
    sql += ' AND material LIKE ?';
    params.push(`%${material.trim()}%`);
  }
  if (typeof q === 'string' && q.trim()) {
    sql += ' AND (name LIKE ? OR description LIKE ? OR material LIKE ?)';
    const term = `%${q.trim()}%`;
    params.push(term, term, term);
  }

  sql += ' ORDER BY is_featured DESC, id ASC';
  const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
  res.json({ products: rows.map(formatProductRow) });
});

app.get('/api/products/:slugOrId', async (req, res) => {
  const param = req.params.slugOrId;
  const { ready, client } = await getActiveSupabaseClient();
  if (ready && client) {
    const numId = Number(param);
    const query = Number.isFinite(numId) && numId > 0
      ? client.from('products').select('*').or(`slug.eq.${param},id.eq.${numId}`).maybeSingle()
      : client.from('products').select('*').eq('slug', param).maybeSingle();
    const { data, error } = await query;
    if (!error && data) {
      res.json({ product: formatSupabaseProduct(data) });
      return;
    }
  }

  const row = db
    .prepare('SELECT * FROM products WHERE slug = ? OR id = ?')
    .get(param, Number(param) || -1) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  res.json({ product: formatProductRow(row) });
});

// ---------- CUSTOMER AUTH ----------

app.post('/api/auth/register', (req, res) => {
  const { name, email, phone, address, password } = req.body ?? {};
  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof phone !== 'string' ||
    typeof password !== 'string'
  ) {
    res.status(400).json({ error: 'Name, email, phone, and password are required.' });
    return;
  }
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.trim();
  const cleanAddress = typeof address === 'string' ? address.trim() : '';

  if (cleanName.length < 2 || !cleanEmail.includes('@') || cleanPhone.length < 8) {
    res.status(400).json({ error: 'Please provide a valid name, email, and phone number.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const pwHash = hashPassword(password);
  const info = db
    .prepare(
      `INSERT INTO users (name, email, phone, address, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'CUSTOMER')`
    )
    .run(cleanName, cleanEmail, cleanPhone, cleanAddress, pwHash);

  const userId = Number(info.lastInsertRowid);
  const token = signAuthToken({
    userId,
    email: cleanEmail,
    name: cleanName,
    role: 'CUSTOMER',
  });

  res.status(201).json({
    token,
    user: {
      id: userId,
      name: cleanName,
      email: cleanEmail,
      phone: cleanPhone,
      address: cleanAddress,
      role: 'CUSTOMER',
    },
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }
  const cleanEmail = email.trim().toLowerCase();
  const user = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(cleanEmail) as Record<string, unknown> | undefined;

  if (!user || !verifyPassword(password, String(user.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signAuthToken({
    userId: Number(user.id),
    email: String(user.email),
    name: String(user.name),
    role: String(user.role) === 'ADMIN' ? 'ADMIN' : 'CUSTOMER',
  });

  res.json({
    token,
    user: {
      id: Number(user.id),
      name: String(user.name),
      email: String(user.email),
      phone: String(user.phone),
      address: String(user.address || ''),
      role: String(user.role),
    },
  });
});

app.post('/api/auth/supabase-sync', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.auth || req.auth.authProvider !== 'supabase' || !req.auth.authUserId) {
    res.status(400).json({ error: 'Supabase authenticated session is required.' });
    return;
  }

  const { ready, client } = await getActiveSupabaseClient(req.auth.accessToken);

  if (req.auth.role === 'ADMIN') {
    let adminName = req.auth.name || 'RAZA FABRICATION Owner';
    if (ready && client) {
      const { data: adminRow } = await client
        .from('admin_users')
        .select('id, full_name, email')
        .eq('auth_user_id', req.auth.authUserId)
        .eq('is_active', true)
        .maybeSingle();
      if (adminRow?.full_name) {
        adminName = String(adminRow.full_name);
      }
    }
    res.json({
      user: {
        id: req.auth.authUserId,
        authUserId: req.auth.authUserId,
        name: adminName,
        email: req.auth.email,
        phone: getSettingsMap().phone1 || '8917446895',
        address: getSettingsMap().address || '',
        role: 'ADMIN',
        authProvider: 'supabase',
      },
    });
    return;
  }

  const body = req.body ?? {};
  const cleanName = String(body.name || req.auth.name || req.auth.email || 'Customer').trim();
  const cleanPhone = String(body.phone || '').trim();
  const cleanAddress = String(body.address || '').trim();
  const cleanCity = String(body.city || 'Sundargarh').trim();
  const cleanPincode = String(body.pincode || '').trim();

  // Keep local mirror for offline fallback
  const localExisting = db
    .prepare('SELECT id, name, phone, address, city, pincode FROM users WHERE auth_user_id = ? OR email = ?')
    .get(req.auth.authUserId, req.auth.email) as Record<string, unknown> | undefined;

  let localUserId = 0;
  if (localExisting) {
    localUserId = Number(localExisting.id);
    db.prepare(
      `UPDATE users SET auth_user_id = ?, name = COALESCE(NULLIF(?, ''), name),
       phone = COALESCE(NULLIF(?, ''), phone), address = COALESCE(NULLIF(?, ''), address)
       WHERE id = ?`
    ).run(req.auth.authUserId, cleanName, cleanPhone, cleanAddress, localUserId);
  } else {
    const info = db
      .prepare(
        `INSERT INTO users (auth_user_id, name, email, phone, address, city, pincode, password_hash, role)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'supabase-auth', 'CUSTOMER')`
      )
      .run(req.auth.authUserId, cleanName, req.auth.email, cleanPhone, cleanAddress, cleanCity, cleanPincode);
    localUserId = Number(info.lastInsertRowid);
  }

  let customerId: number | undefined;
  let profile = {
    name: cleanName || String(localExisting?.name || 'Customer'),
    phone: cleanPhone || String(localExisting?.phone || ''),
    address: cleanAddress || String(localExisting?.address || ''),
    city: cleanCity || String(localExisting?.city || 'Sundargarh'),
    pincode: cleanPincode || String(localExisting?.pincode || ''),
  };

  if (ready && client) {
    const cid = await ensureSupabaseCustomer(client, {
      authUserId: req.auth.authUserId,
      email: req.auth.email,
      fullName: profile.name,
      phone: profile.phone,
      address: profile.address,
      city: profile.city,
      pincode: profile.pincode,
    });
    if (cid) customerId = cid;

    const { data: supaCustomer } = await client
      .from('customers')
      .select('id, full_name, phone, address, city, pincode')
      .eq('auth_user_id', req.auth.authUserId)
      .maybeSingle();

    if (supaCustomer) {
      customerId = Number(supaCustomer.id);
      profile = {
        name: String(supaCustomer.full_name || profile.name),
        phone: String(supaCustomer.phone || profile.phone),
        address: String(supaCustomer.address || profile.address),
        city: String(supaCustomer.city || profile.city),
        pincode: String(supaCustomer.pincode || profile.pincode),
      };
    }
  }

  res.json({
    user: {
      id: customerId || localUserId,
      authUserId: req.auth.authUserId,
      customerId,
      name: profile.name,
      email: req.auth.email,
      phone: profile.phone,
      address: profile.address,
      city: profile.city,
      pincode: profile.pincode,
      role: req.auth.role,
      authProvider: 'supabase',
    },
  });
});

app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  if (req.auth.role === 'ADMIN' && req.auth.authProvider !== 'supabase' && req.auth.userId === 0) {
    res.json({
      user: {
        id: 0,
        name: 'Shop Owner (Admin)',
        email: req.auth.email,
        phone: getSettingsMap().phone1 || '8917446895',
        address: getSettingsMap().address || '',
        role: 'ADMIN',
        authProvider: 'local',
      },
    });
    return;
  }
  if (req.auth.authProvider === 'supabase' && req.auth.authUserId) {
    const { ready, client } = await getActiveSupabaseClient(req.auth.accessToken);
    if (req.auth.role === 'ADMIN') {
      res.json({
        user: {
          id: req.auth.authUserId,
          authUserId: req.auth.authUserId,
          name: req.auth.name || 'RAZA FABRICATION Owner',
          email: req.auth.email,
          phone: getSettingsMap().phone1 || '8917446895',
          address: getSettingsMap().address || '',
          role: 'ADMIN',
          authProvider: 'supabase',
        },
      });
      return;
    }
    if (ready && client) {
      const { data } = await client
        .from('customers')
        .select('id, full_name, email, phone, address, city, pincode')
        .eq('auth_user_id', req.auth.authUserId)
        .maybeSingle();
      if (data) {
        res.json({
          user: {
            id: Number(data.id),
            authUserId: req.auth.authUserId,
            customerId: Number(data.id),
            name: String(data.full_name),
            email: String(data.email),
            phone: String(data.phone || ''),
            address: String(data.address || ''),
            city: String(data.city || 'Sundargarh'),
            pincode: String(data.pincode || ''),
            role: req.auth.role,
            authProvider: 'supabase',
          },
        });
        return;
      }
    }
    const localUser = db
      .prepare('SELECT id, name, email, phone, address, city, pincode FROM users WHERE auth_user_id = ?')
      .get(req.auth.authUserId) as Record<string, unknown> | undefined;
    res.json({
      user: {
        id: localUser ? Number(localUser.id) : req.auth.authUserId,
        authUserId: req.auth.authUserId,
        name: localUser ? String(localUser.name) : req.auth.name,
        email: req.auth.email,
        phone: localUser ? String(localUser.phone || '') : '',
        address: localUser ? String(localUser.address || '') : '',
        city: localUser ? String(localUser.city || 'Sundargarh') : 'Sundargarh',
        pincode: localUser ? String(localUser.pincode || '') : '',
        role: req.auth.role,
        authProvider: 'supabase',
      },
    });
    return;
  }

  const user = db
    .prepare('SELECT id, name, email, phone, address, city, pincode, role, created_at FROM users WHERE id = ?')
    .get(req.auth.userId);
  if (!user) {
    res.status(404).json({ error: 'Account not found' });
    return;
  }
  res.json({ user });
});

app.put('/api/auth/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.auth || (req.auth.authProvider !== 'supabase' && req.auth.userId === 0)) {
    res.status(400).json({ error: 'Profile update not applicable for owner key session.' });
    return;
  }
  const { name, phone, address, city, pincode } = req.body ?? {};
  if (typeof name !== 'string' || typeof phone !== 'string') {
    res.status(400).json({ error: 'Name and phone are required.' });
    return;
  }
  const cleanName = name.trim();
  const cleanPhone = phone.trim();
  const cleanAddress = typeof address === 'string' ? address.trim() : '';
  const cleanCity = typeof city === 'string' && city.trim() ? city.trim() : 'Sundargarh';
  const cleanPincode = typeof pincode === 'string' ? pincode.trim() : '';
  if (cleanName.length < 2 || cleanPhone.length < 8) {
    res.status(400).json({ error: 'Please provide valid name and phone.' });
    return;
  }

  if (req.auth.authProvider === 'supabase' && req.auth.authUserId) {
    db.prepare(
      'UPDATE users SET name = ?, phone = ?, address = ?, city = ?, pincode = ? WHERE auth_user_id = ?'
    ).run(cleanName, cleanPhone, cleanAddress, cleanCity, cleanPincode, req.auth.authUserId);

    const { ready, client } = await getActiveSupabaseClient(req.auth.accessToken);
    let customerId: number | undefined;
    if (ready && client) {
      const cid = await ensureSupabaseCustomer(client, {
        authUserId: req.auth.authUserId,
        email: req.auth.email,
        fullName: cleanName,
        phone: cleanPhone,
        address: cleanAddress,
        city: cleanCity,
        pincode: cleanPincode,
      });
      if (cid) customerId = cid;
      await client
        .from('customers')
        .update({
          full_name: cleanName,
          phone: cleanPhone,
          address: cleanAddress,
          city: cleanCity,
          pincode: cleanPincode,
        })
        .eq('auth_user_id', req.auth.authUserId);
    }

    res.json({
      user: {
        id: customerId || req.auth.authUserId,
        authUserId: req.auth.authUserId,
        customerId,
        name: cleanName,
        email: req.auth.email,
        phone: cleanPhone,
        address: cleanAddress,
        city: cleanCity,
        pincode: cleanPincode,
        role: req.auth.role,
        authProvider: 'supabase',
      },
    });
    return;
  }

  db.prepare('UPDATE users SET name = ?, phone = ?, address = ?, city = ?, pincode = ? WHERE id = ?').run(
    cleanName,
    cleanPhone,
    cleanAddress,
    cleanCity,
    cleanPincode,
    req.auth.userId
  );
  const updated = db
    .prepare('SELECT id, name, email, phone, address, city, pincode, role FROM users WHERE id = ?')
    .get(req.auth.userId);
  res.json({ user: updated });
});

// ---------- ADMIN AUTH (ENV PASSCODE OR FIRST-RUN CLAIM) ----------

function getAdminAuthStatus() {
  const supabaseActive = isSupabaseConfigured();
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const settings = getSettingsMap();
  const claimedHash = settings.adminPasswordHash?.trim() || '';
  return {
    configuredViaSupabase: supabaseActive,
    configuredViaEnv: Boolean(envPasscode),
    needsFirstRunClaim: !supabaseActive && !envPasscode && !claimedHash,
  };
}

app.get('/api/auth/admin/status', (_req, res) => {
  res.json(getAdminAuthStatus());
});

app.post('/api/auth/admin/claim', (req, res) => {
  if (isSupabaseConfigured()) {
    res.status(403).json({
      error:
        'SQLite admin claim is disabled because Supabase Authentication is active. Register and authorize your admin account via Supabase Auth.',
    });
    return;
  }

  const status = getAdminAuthStatus();
  if (!status.needsFirstRunClaim) {
    res.status(409).json({ error: 'Admin password has already been configured.' });
    return;
  }
  const { password } = req.body ?? {};
  if (typeof password !== 'string' || password.trim().length < 8) {
    res.status(400).json({ error: 'Choose an admin password of at least 8 characters.' });
    return;
  }

  const hash = hashPassword(password.trim());
  db.prepare(
    `INSERT INTO site_settings (key, value) VALUES ('adminPasswordHash', ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  ).run(hash);

  const token = signAuthToken({
    userId: 0,
    email: 'owner@razafabrication.local',
    name: 'RAZA FABRICATION Owner',
    role: 'ADMIN',
  });

  res.status(201).json({
    token,
    user: {
      id: 0,
      name: 'RAZA FABRICATION Owner',
      email: 'owner@razafabrication.local',
      phone: getSettingsMap().phone1 || '8917446895',
      address: getSettingsMap().address || '',
      role: 'ADMIN',
    },
  });
});

app.post('/api/auth/admin/login', (req, res) => {
  const { password } = req.body ?? {};
  if (typeof password !== 'string' || !password) {
    res.status(400).json({ error: 'Admin password is required.' });
    return;
  }

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  let authorized = false;

  if (envPasscode) {
    const a = Buffer.from(password);
    const b = Buffer.from(envPasscode);
    authorized = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else if (isSupabaseConfigured()) {
    res.status(403).json({
      error: 'Passcode login is disabled while Supabase Admin Authentication is active. Please sign in with your Supabase Admin email.',
    });
    return;
  } else {
    const storedHash = getSettingsMap().adminPasswordHash?.trim() || '';
    if (!storedHash) {
      res.status(403).json({ error: 'Admin password is not yet claimed.' });
      return;
    }
    authorized = verifyPassword(password, storedHash);
  }

  if (!authorized) {
    res.status(401).json({ error: 'Incorrect admin password.' });
    return;
  }

  const token = signAuthToken({
    userId: 0,
    email: 'owner@razafabrication.local',
    name: 'RAZA FABRICATION Owner',
    role: 'ADMIN',
  });

  res.json({
    token,
    user: {
      id: 0,
      name: 'RAZA FABRICATION Owner',
      email: 'owner@razafabrication.local',
      phone: getSettingsMap().phone1 || '8917446895',
      address: getSettingsMap().address || '',
      role: 'ADMIN',
    },
  });
});

// ---------- ENQUIRIES & CUSTOM QUOTES ----------

app.post('/api/enquiries', optionalAuth, upload.single('referenceImage'), async (req: AuthenticatedRequest, res) => {
  try {
    const body = req.body ?? {};
    const customerName = String(body.customerName || '').trim();
    const customerPhone = String(body.customerPhone || '').trim();
    const customerEmail = String(body.customerEmail || '').trim();
    const productId = body.productId ? Number(body.productId) : null;
    const productName = String(body.productName || '').trim();
    const requiredProduct = String(
      body.requiredProduct || productName || 'Custom Fabrication Enquiry'
    ).trim();
    const dimensions = String(body.dimensions || '').trim();
    const materialPreference = String(body.materialPreference || '').trim();
    const quantity = Math.max(1, Math.min(500, Number(body.quantity) || 1));
    const notes = String(body.notes || '').trim();
    const enquiryType = body.enquiryType === 'CONTACT' ? 'CONTACT' : 'QUOTE';
    const authUserId = req.auth?.authUserId || '';

    if (customerName.length < 2 || customerPhone.length < 8) {
      res.status(400).json({ error: 'Customer name and valid phone number are required.' });
      return;
    }

    let referenceImageUrl = '';
    if (req.file) {
      const cloudUrl = await uploadToCloudinaryIfConfigured(req.file.path);
      referenceImageUrl = cloudUrl || `/uploads/${req.file.filename}`;
    }

    const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
    let createdId = 0;

    if (ready && client) {
      let supaCustomerId: number | null = null;
      if (req.auth?.authUserId) {
        supaCustomerId = await ensureSupabaseCustomer(client, {
          authUserId: req.auth.authUserId,
          email: customerEmail || req.auth.email,
          fullName: customerName,
          phone: customerPhone,
        });
      }

      const payload = {
        customer_id: supaCustomerId,
        auth_user_id: req.auth?.authUserId || null,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        product_id: productId,
        product_name: productName,
        required_product: requiredProduct,
        dimensions,
        material_preference: materialPreference,
        quantity,
        reference_image_url: referenceImageUrl,
        notes,
        enquiry_type: enquiryType,
        status: 'NEW',
      };

      if (isService || req.auth?.authUserId) {
        const { data } = await client.from('enquiries').insert(payload).select('id').single();
        if (data?.id) createdId = Number(data.id);
      } else {
        await client.from('enquiries').insert(payload);
      }
    }

    const info = db
      .prepare(
        `INSERT INTO enquiries (
          auth_user_id, customer_name, customer_phone, customer_email, product_id, product_name,
          required_product, dimensions, material_preference, quantity,
          reference_image_url, notes, enquiry_type, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW')`
      )
      .run(
        authUserId,
        customerName,
        customerPhone,
        customerEmail,
        productId,
        productName,
        requiredProduct,
        dimensions,
        materialPreference,
        quantity,
        referenceImageUrl,
        notes,
        enquiryType
      );

    if (!createdId) createdId = Number(info.lastInsertRowid);

    res.status(201).json({
      id: createdId,
      message: 'Enquiry submitted successfully.',
      referenceImageUrl,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to submit enquiry.';
    res.status(400).json({ error: message });
  }
});

// ---------- FABRICATION BOOKINGS & DELIVERY DETAILS ----------

function generateBookingCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `BK-${num}`;
}

app.post('/api/bookings', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const body = req.body ?? {};
    const productId = body.productId ? Number(body.productId) : null;
    const productName = String(body.productName || body.requiredProduct || '').trim();
    const dimensions = String(body.dimensions || '').trim();
    const material = String(body.material || body.materialPreference || '').trim();
    const quantity = Math.max(1, Math.min(500, Math.floor(Number(body.quantity) || 1)));
    const estimatedPriceInr =
      body.estimatedPriceInr !== undefined && body.estimatedPriceInr !== null && Number(body.estimatedPriceInr) > 0
        ? Math.round(Number(body.estimatedPriceInr))
        : null;
    const customerName = String(body.customerName || '').trim();
    const customerPhone = String(body.customerPhone || '').trim();
    const customerEmail = String(body.customerEmail || req.auth?.email || '').trim();
    const deliveryAddress = String(body.deliveryAddress || '').trim();
    const city = String(body.city || 'Sundargarh').trim() || 'Sundargarh';
    const pincode = String(body.pincode || '').trim();
    const preferredDate = String(body.preferredDate || '').trim();
    const notes = String(body.notes || '').trim();

    if (!productName || customerName.length < 2 || customerPhone.length < 8 || deliveryAddress.length < 5) {
      res.status(400).json({
        error: 'Product details, customer name, valid phone number, and delivery address are required.',
      });
      return;
    }

    const bookingCode = generateBookingCode();
    const localUserId = req.auth && req.auth.userId > 0 ? req.auth.userId : null;
    const authUserId = req.auth?.authUserId || '';

    const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
    let createdBooking: Record<string, unknown> | null = null;

    if (ready && client) {
      let supaCustomerId: number | null = null;
      if (req.auth?.authUserId) {
        supaCustomerId = await ensureSupabaseCustomer(client, {
          authUserId: req.auth.authUserId,
          email: customerEmail || req.auth.email,
          fullName: customerName,
          phone: customerPhone,
          address: deliveryAddress,
          city,
          pincode,
        });
      }

      const bookingPayload = {
        booking_code: bookingCode,
        customer_id: supaCustomerId,
        auth_user_id: req.auth?.authUserId || null,
        product_id: productId,
        product_name: productName,
        dimensions,
        material,
        quantity,
        estimated_price_inr: estimatedPriceInr,
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        delivery_address: deliveryAddress,
        city,
        pincode,
        booking_status: 'Pending',
        preferred_date: preferredDate || null,
        notes,
      };

      if (isService || req.auth?.authUserId) {
        const { data: bkData, error: bkErr } = await client
          .from('bookings')
          .insert(bookingPayload)
          .select('*')
          .single();
        if (bkErr) throw new Error(bkErr.message);

        const { data: delivData } = await client
          .from('delivery_details')
          .insert({
            booking_id: bkData.id,
            customer_id: supaCustomerId,
            auth_user_id: req.auth?.authUserId || null,
            recipient_name: customerName,
            recipient_phone: customerPhone,
            address_line: deliveryAddress,
            city,
            pincode,
            expected_delivery_date: preferredDate || null,
            delivery_status: 'Pending',
            delivery_notes: notes,
          })
          .select('*')
          .single();

        createdBooking = formatSupabaseBooking(bkData, delivData);
      } else {
        const { error: bkErr } = await client.from('bookings').insert(bookingPayload);
        if (bkErr) throw new Error(bkErr.message);
      }
    }

    // Also store locally as secondary backup
    const localTx = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO bookings (
            booking_code, user_id, auth_user_id, product_id, product_name,
            dimensions, material, quantity, estimated_price_inr,
            customer_name, customer_phone, customer_email,
            delivery_address, city, pincode, booking_status, preferred_date, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?, ?)`
        )
        .run(
          bookingCode,
          localUserId,
          authUserId,
          productId,
          productName,
          dimensions,
          material,
          quantity,
          estimatedPriceInr,
          customerName,
          customerPhone,
          customerEmail,
          deliveryAddress,
          city,
          pincode,
          preferredDate,
          notes
        );
      const bId = Number(info.lastInsertRowid);
      db.prepare(
        `INSERT INTO delivery_details (
          booking_id, user_id, auth_user_id, recipient_name, recipient_phone,
          address_line, city, pincode, expected_delivery_date, delivery_status, delivery_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`
      ).run(
        bId,
        localUserId,
        authUserId,
        customerName,
        customerPhone,
        deliveryAddress,
        city,
        pincode,
        preferredDate,
        notes
      );
      return bId;
    });

    const localId = localTx();

    res.status(201).json({
      booking: createdBooking || {
        id: localId,
        bookingCode,
        customerId: localUserId,
        productId,
        productName,
        dimensions,
        material,
        quantity,
        estimatedPriceInr,
        customerName,
        customerPhone,
        customerEmail,
        deliveryAddress,
        city,
        pincode,
        bookingStatus: 'Pending',
        preferredDate,
        notes,
        createdAt: new Date().toISOString(),
        delivery: {
          bookingId: localId,
          recipientName: customerName,
          recipientPhone: customerPhone,
          addressLine: deliveryAddress,
          city,
          pincode,
          expectedDeliveryDate: preferredDate,
          actualDeliveryDate: '',
          deliveryStatus: 'Pending',
          trackingNumber: '',
          carrierOrDriver: '',
          deliveryNotes: notes,
        },
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to save booking.';
    res.status(400).json({ error: message });
  }
});

app.get('/api/bookings/my', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const { ready, client } = await getActiveSupabaseClient(req.auth.accessToken);
  if (ready && client && req.auth.authUserId) {
    const { data: rows, error } = await client
      .from('bookings')
      .select('*')
      .eq('auth_user_id', req.auth.authUserId)
      .order('id', { ascending: false });

    if (!error && rows) {
      const bookingIds = rows.map((r) => Number(r.id));
      let deliveryMap = new Map<number, Record<string, unknown>>();
      if (bookingIds.length > 0) {
        const { data: delivRows } = await client
          .from('delivery_details')
          .select('*')
          .in('booking_id', bookingIds);
        for (const d of delivRows || []) {
          if (d.booking_id) deliveryMap.set(Number(d.booking_id), d);
        }
      }
      res.json({
        bookings: rows.map((r) => formatSupabaseBooking(r, deliveryMap.get(Number(r.id)))),
      });
      return;
    }
  }

  const rows = (
    req.auth.authUserId
      ? db
          .prepare('SELECT * FROM bookings WHERE auth_user_id = ? ORDER BY id DESC')
          .all(req.auth.authUserId)
      : db
          .prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY id DESC')
          .all(req.auth.userId)
  ) as Record<string, unknown>[];

  const getDeliv = db.prepare('SELECT * FROM delivery_details WHERE booking_id = ? LIMIT 1');
  res.json({
    bookings: rows.map((r) => {
      const d = getDeliv.get(Number(r.id)) as Record<string, unknown> | undefined;
      return formatSupabaseBooking(r, d || null);
    }),
  });
});

app.get('/api/bookings/:bookingCode/track', async (req, res) => {
  const bookingCode = req.params.bookingCode.trim().toUpperCase();
  const phone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';
  if (!bookingCode || phone.length < 4) {
    res.status(400).json({ error: 'Booking code and phone number are required.' });
    return;
  }

  const { ready, client } = await getActiveSupabaseClient();
  if (ready && client) {
    const { data } = await client.rpc('track_booking_by_code', {
      p_booking_code: bookingCode,
      p_phone: phone,
    });
    const match = Array.isArray(data) ? data[0] : null;
    if (match) {
      res.json({
        booking: {
          bookingCode: String(match.booking_code),
          productName: String(match.product_name),
          dimensions: String(match.dimensions || ''),
          material: String(match.material || ''),
          quantity: Number(match.quantity || 1),
          estimatedPriceInr: match.estimated_price_inr ? Number(match.estimated_price_inr) : null,
          bookingStatus: normalizeWorkflowStatus(match.booking_status),
          deliveryStatus: normalizeWorkflowStatus(match.delivery_status),
          expectedDeliveryDate: match.expected_delivery_date ? String(match.expected_delivery_date) : '',
          trackingNumber: String(match.tracking_number || ''),
          createdAt: String(match.created_at),
        },
      });
      return;
    }
  }

  const row = db
    .prepare('SELECT * FROM bookings WHERE UPPER(booking_code) = ? AND customer_phone = ?')
    .get(bookingCode, phone) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'No matching booking found for that code and phone.' });
    return;
  }
  const deliv = db
    .prepare('SELECT * FROM delivery_details WHERE booking_id = ? LIMIT 1')
    .get(Number(row.id)) as Record<string, unknown> | undefined;

  res.json({
    booking: {
      bookingCode: String(row.booking_code),
      productName: String(row.product_name),
      dimensions: String(row.dimensions || ''),
      material: String(row.material || ''),
      quantity: Number(row.quantity || 1),
      estimatedPriceInr: row.estimated_price_inr ? Number(row.estimated_price_inr) : null,
      bookingStatus: normalizeWorkflowStatus(row.booking_status),
      deliveryStatus: normalizeWorkflowStatus(deliv?.delivery_status || row.booking_status),
      expectedDeliveryDate: deliv?.expected_delivery_date ? String(deliv.expected_delivery_date) : '',
      trackingNumber: deliv?.tracking_number ? String(deliv.tracking_number) : '',
      createdAt: String(row.created_at),
    },
  });
});

// ---------- ORDERS & PAYMENTS (COD + SECURE RAZORPAY) ----------

interface CartInputItem {
  productId: number;
  quantity: number;
  selectedOptions?: string;
  dimensions?: string;
}

async function validateAndPriceCartItems(items: CartInputItem[]) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error('Your cart is empty.');
  }

  const getLocalProduct = db.prepare('SELECT * FROM products WHERE id = ?');
  const { ready, client } = await getActiveSupabaseClient();

  const pricedItems: {
    productId: number;
    productName: string;
    imageUrl: string;
    dimensions: string;
    unitPriceInr: number;
    quantity: number;
    selectedOptions: string;
  }[] = [];

  let subtotalInr = 0;

  for (const item of items) {
    const productId = Number(item.productId);
    const quantity = Math.floor(Number(item.quantity));
    if (!Number.isFinite(productId) || !Number.isFinite(quantity) || quantity < 1 || quantity > 50) {
      throw new Error('Invalid cart quantity.');
    }

    let row: Record<string, unknown> | undefined;
    if (ready && client) {
      const { data } = await client.from('products').select('*').eq('id', productId).maybeSingle();
      if (data) row = data;
    }
    if (!row) {
      row = getLocalProduct.get(productId) as Record<string, unknown> | undefined;
    }

    if (!row) {
      throw new Error('One or more selected products no longer exist.');
    }
    if (row.pricing_type !== 'FIXED' || row.price_inr === null || Number(row.price_inr) <= 0) {
      throw new Error(
        `"${String(row.name)}" requires a custom quote and cannot be ordered via direct checkout.`
      );
    }

    const unitPriceInr = Number(row.price_inr);
    subtotalInr += unitPriceInr * quantity;
    pricedItems.push({
      productId,
      productName: String(row.name),
      imageUrl: String(row.image_url),
      dimensions: typeof item.dimensions === 'string' ? item.dimensions.trim() : '',
      unitPriceInr,
      quantity,
      selectedOptions: typeof item.selectedOptions === 'string' ? item.selectedOptions.trim() : '',
    });
  }

  return { pricedItems, subtotalInr, deliveryInr: 0, totalInr: subtotalInr };
}

function generateOrderNumber(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `RF-${num}`;
}

app.post('/api/orders/cod', optionalAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const {
      customerName,
      customerPhone,
      customerEmail,
      deliveryAddress,
      city,
      pincode,
      items,
      notes,
    } = req.body ?? {};

    if (
      typeof customerName !== 'string' ||
      typeof customerPhone !== 'string' ||
      typeof deliveryAddress !== 'string' ||
      typeof city !== 'string' ||
      typeof pincode !== 'string'
    ) {
      res.status(400).json({ error: 'All delivery details are required.' });
      return;
    }

    if (
      customerName.trim().length < 2 ||
      customerPhone.trim().length < 8 ||
      deliveryAddress.trim().length < 5 ||
      pincode.trim().length < 4
    ) {
      res.status(400).json({ error: 'Please enter valid delivery contact details and pincode.' });
      return;
    }

    const { pricedItems, subtotalInr, deliveryInr, totalInr } =
      await validateAndPriceCartItems(items);

    const orderNumber = generateOrderNumber();
    const userId = req.auth && req.auth.userId > 0 ? req.auth.userId : null;
    const authUserId = req.auth?.authUserId || '';
    const cleanEmail = typeof customerEmail === 'string' ? customerEmail.trim() : '';
    const cleanNotes = typeof notes === 'string' ? notes.trim() : '';

    const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
    let supaOrderId = 0;

    if (ready && client) {
      let supaCustomerId: number | null = null;
      if (req.auth?.authUserId) {
        supaCustomerId = await ensureSupabaseCustomer(client, {
          authUserId: req.auth.authUserId,
          email: cleanEmail || req.auth.email,
          fullName: customerName.trim(),
          phone: customerPhone.trim(),
          address: deliveryAddress.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
        });
      }

      const orderPayload = {
        order_number: orderNumber,
        customer_id: supaCustomerId,
        auth_user_id: req.auth?.authUserId || null,
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        customer_email: cleanEmail,
        delivery_address: deliveryAddress.trim(),
        city: city.trim(),
        pincode: pincode.trim(),
        payment_method: 'COD',
        payment_status: 'PENDING',
        order_status: 'Pending',
        subtotal_inr: subtotalInr,
        delivery_inr: deliveryInr,
        total_inr: totalInr,
        notes: cleanNotes,
      };

      if (isService || req.auth?.authUserId) {
        const { data: ordData, error: ordErr } = await client
          .from('orders')
          .insert(orderPayload)
          .select('id')
          .single();
        if (ordErr) throw new Error(ordErr.message);
        supaOrderId = Number(ordData.id);

        await client.from('order_items').insert(
          pricedItems.map((i) => ({
            order_id: supaOrderId,
            product_id: i.productId,
            product_name: i.productName,
            image_url: i.imageUrl,
            dimensions: i.dimensions,
            unit_price_inr: i.unitPriceInr,
            quantity: i.quantity,
            selected_options: i.selectedOptions,
          }))
        );

        await client.from('delivery_details').insert({
          order_id: supaOrderId,
          customer_id: supaCustomerId,
          auth_user_id: req.auth?.authUserId || null,
          recipient_name: customerName.trim(),
          recipient_phone: customerPhone.trim(),
          address_line: deliveryAddress.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
          delivery_status: 'Pending',
          delivery_notes: cleanNotes,
        });

        await client.from('payments').insert({
          order_id: supaOrderId,
          customer_id: supaCustomerId,
          auth_user_id: req.auth?.authUserId || null,
          payment_method: 'COD',
          payment_status: 'PENDING',
          amount_inr: totalInr,
          currency: 'INR',
        });
      } else {
        await client.from('orders').insert(orderPayload);
      }
    }

    const createOrderTx = db.transaction(() => {
      const orderRes = db
        .prepare(
          `INSERT INTO orders (
            order_number, user_id, auth_user_id, customer_name, customer_phone, customer_email,
            delivery_address, city, pincode, payment_method, payment_status,
            order_status, subtotal_inr, delivery_inr, total_inr, notes
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'COD', 'PENDING', 'Pending', ?, ?, ?, ?)`
        )
        .run(
          orderNumber,
          userId,
          authUserId,
          customerName.trim(),
          customerPhone.trim(),
          cleanEmail,
          deliveryAddress.trim(),
          city.trim(),
          pincode.trim(),
          subtotalInr,
          deliveryInr,
          totalInr,
          cleanNotes
        );

      const orderId = Number(orderRes.lastInsertRowid);
      const insertItem = db.prepare(
        `INSERT INTO order_items (
          order_id, product_id, product_name, image_url, dimensions, unit_price_inr, quantity, selected_options
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const item of pricedItems) {
        insertItem.run(
          orderId,
          item.productId,
          item.productName,
          item.imageUrl,
          item.dimensions,
          item.unitPriceInr,
          item.quantity,
          item.selectedOptions
        );
      }

      db.prepare(
        `INSERT INTO delivery_details (
          order_id, user_id, auth_user_id, recipient_name, recipient_phone,
          address_line, city, pincode, delivery_status, delivery_notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending', ?)`
      ).run(
        orderId,
        userId,
        authUserId,
        customerName.trim(),
        customerPhone.trim(),
        deliveryAddress.trim(),
        city.trim(),
        pincode.trim(),
        cleanNotes
      );

      db.prepare(
        `INSERT INTO payments (
          order_id, user_id, auth_user_id, payment_method, payment_status, amount_inr, currency
        ) VALUES (?, ?, ?, 'COD', 'PENDING', ?, 'INR')`
      ).run(orderId, userId, authUserId, totalInr);

      return orderId;
    });

    const localOrderId = createOrderTx();
    res.status(201).json({
      order: {
        id: supaOrderId || localOrderId,
        orderNumber,
        paymentMethod: 'COD',
        paymentStatus: 'PENDING',
        orderStatus: 'Pending',
        subtotalInr,
        deliveryInr,
        totalInr,
        items: pricedItems,
        delivery: {
          recipientName: customerName.trim(),
          recipientPhone: customerPhone.trim(),
          addressLine: deliveryAddress.trim(),
          city: city.trim(),
          pincode: pincode.trim(),
          deliveryStatus: 'Pending',
          expectedDeliveryDate: '',
          actualDeliveryDate: '',
          trackingNumber: '',
          carrierOrDriver: '',
          deliveryNotes: cleanNotes,
        },
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to place order.';
    res.status(400).json({ error: message });
  }
});

app.post(
  '/api/orders/razorpay/create-order',
  optionalAuth,
  async (req: AuthenticatedRequest, res) => {
    try {
      const keyId = process.env.RAZORPAY_KEY_ID?.trim();
      const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
      if (!keyId || !keySecret) {
        res.status(503).json({
          error:
            'Online payment via Razorpay is not configured on this server yet. Please use Cash on Delivery or configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
        });
        return;
      }

      const {
        customerName,
        customerPhone,
        customerEmail,
        deliveryAddress,
        city,
        pincode,
        items,
      } = req.body ?? {};

      if (
        typeof customerName !== 'string' ||
        typeof customerPhone !== 'string' ||
        typeof deliveryAddress !== 'string' ||
        typeof city !== 'string' ||
        typeof pincode !== 'string'
      ) {
        res.status(400).json({ error: 'All delivery details are required.' });
        return;
      }

      const { pricedItems, subtotalInr, deliveryInr, totalInr } =
        await validateAndPriceCartItems(items);

      const orderNumber = generateOrderNumber();
      const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');

      const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: totalInr * 100,
          currency: 'INR',
          receipt: orderNumber,
        }),
      });

      if (!rzpResponse.ok) {
        res.status(502).json({ error: 'Unable to initiate Razorpay payment order.' });
        return;
      }

      const rzpOrder = (await rzpResponse.json()) as { id: string; amount: number; currency: string };
      const userId = req.auth && req.auth.userId > 0 ? req.auth.userId : null;
      const authUserId = req.auth?.authUserId || '';
      const cleanEmail = typeof customerEmail === 'string' ? customerEmail.trim() : '';

      const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
      let supaOrderId = 0;

      if (ready && client && (isService || req.auth?.authUserId)) {
        let supaCustomerId: number | null = null;
        if (req.auth?.authUserId) {
          supaCustomerId = await ensureSupabaseCustomer(client, {
            authUserId: req.auth.authUserId,
            email: cleanEmail || req.auth.email,
            fullName: customerName.trim(),
            phone: customerPhone.trim(),
            address: deliveryAddress.trim(),
            city: city.trim(),
            pincode: pincode.trim(),
          });
        }

        const { data: ordData } = await client
          .from('orders')
          .insert({
            order_number: orderNumber,
            customer_id: supaCustomerId,
            auth_user_id: req.auth?.authUserId || null,
            customer_name: customerName.trim(),
            customer_phone: customerPhone.trim(),
            customer_email: cleanEmail,
            delivery_address: deliveryAddress.trim(),
            city: city.trim(),
            pincode: pincode.trim(),
            payment_method: 'RAZORPAY',
            payment_status: 'PENDING',
            order_status: 'Pending',
            subtotal_inr: subtotalInr,
            delivery_inr: deliveryInr,
            total_inr: totalInr,
            razorpay_order_id: rzpOrder.id,
          })
          .select('id')
          .single();

        if (ordData?.id) {
          supaOrderId = Number(ordData.id);
          await client.from('order_items').insert(
            pricedItems.map((i) => ({
              order_id: supaOrderId,
              product_id: i.productId,
              product_name: i.productName,
              image_url: i.imageUrl,
              dimensions: i.dimensions,
              unit_price_inr: i.unitPriceInr,
              quantity: i.quantity,
              selected_options: i.selectedOptions,
            }))
          );
          await client.from('delivery_details').insert({
            order_id: supaOrderId,
            customer_id: supaCustomerId,
            auth_user_id: req.auth?.authUserId || null,
            recipient_name: customerName.trim(),
            recipient_phone: customerPhone.trim(),
            address_line: deliveryAddress.trim(),
            city: city.trim(),
            pincode: pincode.trim(),
            delivery_status: 'Pending',
          });
          await client.from('payments').insert({
            order_id: supaOrderId,
            customer_id: supaCustomerId,
            auth_user_id: req.auth?.authUserId || null,
            payment_method: 'RAZORPAY',
            payment_status: 'PENDING',
            amount_inr: totalInr,
            currency: 'INR',
            razorpay_order_id: rzpOrder.id,
          });
        }
      }

      const localOrderId = db.transaction(() => {
        const orderRes = db
          .prepare(
            `INSERT INTO orders (
              order_number, user_id, auth_user_id, customer_name, customer_phone, customer_email,
              delivery_address, city, pincode, payment_method, payment_status,
              order_status, subtotal_inr, delivery_inr, total_inr, razorpay_order_id
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'RAZORPAY', 'PENDING', 'Pending', ?, ?, ?, ?)`
          )
          .run(
            orderNumber,
            userId,
            authUserId,
            customerName.trim(),
            customerPhone.trim(),
            cleanEmail,
            deliveryAddress.trim(),
            city.trim(),
            pincode.trim(),
            subtotalInr,
            deliveryInr,
            totalInr,
            rzpOrder.id
          );

        const createdId = Number(orderRes.lastInsertRowid);
        const insertItem = db.prepare(
          `INSERT INTO order_items (
            order_id, product_id, product_name, image_url, dimensions, unit_price_inr, quantity, selected_options
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        );
        for (const item of pricedItems) {
          insertItem.run(
            createdId,
            item.productId,
            item.productName,
            item.imageUrl,
            item.dimensions,
            item.unitPriceInr,
            item.quantity,
            item.selectedOptions
          );
        }
        db.prepare(
          `INSERT INTO delivery_details (
            order_id, user_id, auth_user_id, recipient_name, recipient_phone,
            address_line, city, pincode, delivery_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
        ).run(
          createdId,
          userId,
          authUserId,
          customerName.trim(),
          customerPhone.trim(),
          deliveryAddress.trim(),
          city.trim(),
          pincode.trim()
        );
        db.prepare(
          `INSERT INTO payments (
            order_id, user_id, auth_user_id, payment_method, payment_status, amount_inr, currency, razorpay_order_id
          ) VALUES (?, ?, ?, 'RAZORPAY', 'PENDING', ?, 'INR', ?)`
        ).run(createdId, userId, authUserId, totalInr, rzpOrder.id);

        return createdId;
      })();

      res.json({
        orderId: supaOrderId || localOrderId,
        orderNumber,
        razorpayOrderId: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        keyId,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to create Razorpay order.';
      res.status(400).json({ error: message });
    }
  }
);

app.post('/api/orders/razorpay/verify', async (req, res) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keySecret) {
    res.status(503).json({ error: 'Razorpay verification is not configured.' });
    return;
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body ?? {};
  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string'
  ) {
    res.status(400).json({ error: 'Invalid payment verification payload.' });
    return;
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const sigBuf = Buffer.from(razorpay_signature);
  const expBuf = Buffer.from(expectedSignature);
  const valid =
    sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

  const adminClient = getSupabaseAdminClient();
  if (adminClient) {
    const { data: supaOrder } = await adminClient
      .from('orders')
      .select('*')
      .eq('razorpay_order_id', razorpay_order_id)
      .maybeSingle();

    if (supaOrder) {
      if (!valid) {
        await adminClient.from('orders').update({ payment_status: 'FAILED' }).eq('id', supaOrder.id);
        await adminClient.from('payments').update({ payment_status: 'FAILED' }).eq('order_id', supaOrder.id);
        res.status(400).json({ error: 'Payment signature verification failed.' });
        return;
      }

      await adminClient
        .from('orders')
        .update({
          payment_status: 'PAID',
          order_status: 'Confirmed',
          razorpay_payment_id,
        })
        .eq('id', supaOrder.id);

      await adminClient
        .from('payments')
        .update({
          payment_status: 'PAID',
          razorpay_payment_id,
          paid_at: new Date().toISOString(),
        })
        .eq('order_id', supaOrder.id);

      await adminClient
        .from('delivery_details')
        .update({ delivery_status: 'Confirmed' })
        .eq('order_id', supaOrder.id);

      const { data: supaItems } = await adminClient
        .from('order_items')
        .select('*')
        .eq('order_id', supaOrder.id);

      res.json({
        verified: true,
        order: formatSupabaseOrder(supaOrder, supaItems || [], null),
      });
      return;
    }
  }

  const order = db
    .prepare('SELECT * FROM orders WHERE razorpay_order_id = ?')
    .get(razorpay_order_id) as Record<string, unknown> | undefined;

  if (!order) {
    res.status(404).json({ error: 'Order not found for Razorpay order ID.' });
    return;
  }

  if (!valid) {
    db.prepare(`UPDATE orders SET payment_status = 'FAILED' WHERE id = ?`).run(Number(order.id));
    db.prepare(`UPDATE payments SET payment_status = 'FAILED' WHERE order_id = ?`).run(Number(order.id));
    res.status(400).json({ error: 'Payment signature verification failed.' });
    return;
  }

  db.prepare(
    `UPDATE orders
     SET payment_status = 'PAID', order_status = 'Confirmed', razorpay_payment_id = ?
     WHERE id = ?`
  ).run(razorpay_payment_id, Number(order.id));

  db.prepare(
    `UPDATE payments
     SET payment_status = 'PAID', razorpay_payment_id = ?, paid_at = datetime('now')
     WHERE order_id = ?`
  ).run(razorpay_payment_id, Number(order.id));

  db.prepare(`UPDATE delivery_details SET delivery_status = 'Confirmed' WHERE order_id = ?`).run(
    Number(order.id)
  );

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(Number(order.id));

  res.json({
    verified: true,
    order: {
      orderNumber: String(order.order_number),
      paymentMethod: 'RAZORPAY',
      paymentStatus: 'PAID',
      orderStatus: 'Confirmed',
      totalInr: Number(order.total_inr),
      items,
    },
  });
});

app.get('/api/orders/my', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (!req.auth) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const { ready, client } = await getActiveSupabaseClient(req.auth.accessToken);
  if (ready && client && req.auth.authUserId) {
    const { data: supaOrders, error } = await client
      .from('orders')
      .select('*')
      .eq('auth_user_id', req.auth.authUserId)
      .order('id', { ascending: false });

    if (!error && supaOrders) {
      const orderIds = supaOrders.map((o) => Number(o.id));
      const itemsByOrder = new Map<number, Record<string, unknown>[]>();
      const deliveryByOrder = new Map<number, Record<string, unknown>>();

      if (orderIds.length > 0) {
        const [{ data: itemsRows }, { data: delivRows }] = await Promise.all([
          client.from('order_items').select('*').in('order_id', orderIds),
          client.from('delivery_details').select('*').in('order_id', orderIds),
        ]);
        for (const item of itemsRows || []) {
          const oid = Number(item.order_id);
          const list = itemsByOrder.get(oid) || [];
          list.push(item);
          itemsByOrder.set(oid, list);
        }
        for (const d of delivRows || []) {
          if (d.order_id) deliveryByOrder.set(Number(d.order_id), d);
        }
      }

      res.json({
        orders: supaOrders.map((o) =>
          formatSupabaseOrder(
            o,
            itemsByOrder.get(Number(o.id)) || [],
            deliveryByOrder.get(Number(o.id))
          )
        ),
      });
      return;
    }
  }

  const orders = (
    req.auth.authUserId
      ? db.prepare('SELECT * FROM orders WHERE auth_user_id = ? ORDER BY id DESC').all(req.auth.authUserId)
      : db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(req.auth.userId)
  ) as Record<string, unknown>[];

  const getItems = db.prepare(
    `SELECT id, product_id as productId, product_name as productName, image_url as imageUrl,
            dimensions, unit_price_inr as unitPriceInr, quantity, selected_options as selectedOptions
     FROM order_items WHERE order_id = ?`
  );
  const getDelivery = db.prepare('SELECT * FROM delivery_details WHERE order_id = ? LIMIT 1');

  const formatted = orders.map((o) => {
    const d = getDelivery.get(Number(o.id)) as Record<string, unknown> | undefined;
    return {
      id: Number(o.id),
      orderNumber: String(o.order_number),
      customerName: String(o.customer_name),
      customerPhone: String(o.customer_phone),
      deliveryAddress: String(o.delivery_address),
      city: String(o.city),
      pincode: String(o.pincode),
      paymentMethod: String(o.payment_method),
      paymentStatus: String(o.payment_status),
      orderStatus: normalizeWorkflowStatus(o.order_status),
      subtotalInr: Number(o.subtotal_inr),
      deliveryInr: Number(o.delivery_inr),
      totalInr: Number(o.total_inr),
      createdAt: String(o.created_at),
      items: getItems.all(Number(o.id)),
      delivery: formatSupabaseDelivery(d || null),
    };
  });

  res.json({ orders: formatted });
});

app.get('/api/orders/:orderNumber/track', async (req, res) => {
  const orderNumber = req.params.orderNumber.trim().toUpperCase();
  const phone = typeof req.query.phone === 'string' ? req.query.phone.trim() : '';
  if (!orderNumber || phone.length < 4) {
    res.status(400).json({ error: 'Order number and phone number are required to track.' });
    return;
  }

  const { ready, client } = await getActiveSupabaseClient();
  if (ready && client) {
    const { data } = await client.rpc('track_order_by_number', {
      p_order_number: orderNumber,
      p_phone: phone,
    });
    const match = Array.isArray(data) ? data[0] : null;
    if (match) {
      res.json({
        order: {
          orderNumber: String(match.order_number),
          orderStatus: normalizeWorkflowStatus(match.order_status),
          paymentMethod: String(match.payment_method),
          paymentStatus: String(match.payment_status),
          totalInr: Number(match.total_inr),
          createdAt: String(match.created_at),
          delivery: {
            deliveryStatus: normalizeWorkflowStatus(match.delivery_status),
            expectedDeliveryDate: match.expected_delivery_date
              ? String(match.expected_delivery_date)
              : '',
            trackingNumber: String(match.tracking_number || ''),
            carrierOrDriver: String(match.carrier_or_driver || ''),
          },
          items: [],
        },
      });
      return;
    }
  }

  const order = db
    .prepare('SELECT * FROM orders WHERE UPPER(order_number) = ? AND customer_phone = ?')
    .get(orderNumber, phone) as Record<string, unknown> | undefined;

  if (!order) {
    res.status(404).json({ error: 'No matching order found for that order number and phone.' });
    return;
  }

  const items = db
    .prepare(
      `SELECT id, product_name as productName, unit_price_inr as unitPriceInr, quantity, selected_options as selectedOptions
       FROM order_items WHERE order_id = ?`
    )
    .all(Number(order.id));
  const deliv = db
    .prepare('SELECT * FROM delivery_details WHERE order_id = ? LIMIT 1')
    .get(Number(order.id)) as Record<string, unknown> | undefined;

  res.json({
    order: {
      orderNumber: String(order.order_number),
      orderStatus: normalizeWorkflowStatus(order.order_status),
      paymentMethod: String(order.payment_method),
      paymentStatus: String(order.payment_status),
      totalInr: Number(order.total_inr),
      createdAt: String(order.created_at),
      delivery: formatSupabaseDelivery(deliv || null),
      items,
    },
  });
});

// ---------- ADMIN ROUTES (PROTECTED BY requireAdmin) ----------

app.get('/api/admin/overview', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const supabaseStatus = await getSupabaseStatus();
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);

  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    try {
      const [
        productsRes,
        categoriesRes,
        enquiriesRes,
        bookingsRes,
        ordersRes,
        orderItemsRes,
        deliveryRes,
        customersRes,
        projectsRes,
        galleryRes,
        videosRes,
        settingsRes,
      ] = await Promise.all([
        client.from('products').select('*').order('id', { ascending: false }),
        client.from('categories').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true }),
        client.from('enquiries').select('*').order('id', { ascending: false }),
        client.from('bookings').select('*').order('id', { ascending: false }),
        client.from('orders').select('*').order('id', { ascending: false }),
        client.from('order_items').select('*'),
        client.from('delivery_details').select('*'),
        client.from('customers').select('*').order('id', { ascending: false }),
        client.from('projects').select('*').order('id', { ascending: false }),
        client.from('gallery_images').select('*').order('id', { ascending: false }),
        client.from('workshop_videos').select('*').order('id', { ascending: false }),
        client.from('site_settings').select('key, value').neq('key', 'adminPasswordHash'),
      ]);

      const itemsByOrder = new Map<number, Record<string, unknown>[]>();
      for (const item of orderItemsRes.data || []) {
        const oid = Number(item.order_id);
        const list = itemsByOrder.get(oid) || [];
        list.push(item);
        itemsByOrder.set(oid, list);
      }

      const delivByOrder = new Map<number, Record<string, unknown>>();
      const delivByBooking = new Map<number, Record<string, unknown>>();
      for (const d of deliveryRes.data || []) {
        if (d.order_id) delivByOrder.set(Number(d.order_id), d);
        if (d.booking_id) delivByBooking.set(Number(d.booking_id), d);
      }

      const settingsMap: Record<string, string> = {};
      for (const row of settingsRes.data || []) {
        settingsMap[String(row.key)] = String(row.value);
      }

      res.json({
        supabaseStatus,
        dataSource: 'supabase',
        products: (productsRes.data || []).map(formatSupabaseProduct),
        categories: (categoriesRes.data || []).map((c) => ({
          id: Number(c.id),
          slug: String(c.slug),
          name: String(c.name),
          collectionGroup: String(c.collection_group),
          description: String(c.description),
          imageUrl: String(c.image_url),
          sortOrder: Number(c.sort_order),
        })),
        enquiries: (enquiriesRes.data || []).map((e) => ({
          id: Number(e.id),
          customerName: String(e.customer_name),
          customerPhone: String(e.customer_phone),
          customerEmail: String(e.customer_email || ''),
          productId: e.product_id ? Number(e.product_id) : null,
          productName: String(e.product_name || ''),
          requiredProduct: String(e.required_product),
          dimensions: String(e.dimensions || ''),
          materialPreference: String(e.material_preference || ''),
          quantity: Number(e.quantity || 1),
          referenceImageUrl: String(e.reference_image_url || ''),
          notes: String(e.notes || ''),
          enquiryType: String(e.enquiry_type) as 'QUOTE' | 'CONTACT',
          status: String(e.status) as 'NEW' | 'CONTACTED' | 'QUOTED' | 'CLOSED',
          createdAt: String(e.created_at || ''),
        })),
        bookings: (bookingsRes.data || []).map((b) =>
          formatSupabaseBooking(b, delivByBooking.get(Number(b.id)))
        ),
        orders: (ordersRes.data || []).map((o) =>
          formatSupabaseOrder(
            o,
            itemsByOrder.get(Number(o.id)) || [],
            delivByOrder.get(Number(o.id))
          )
        ),
        customers: (customersRes.data || []).map((c) => ({
          id: Number(c.id),
          name: String(c.full_name),
          email: String(c.email),
          phone: String(c.phone || ''),
          address: String(c.address || ''),
          city: String(c.city || ''),
          createdAt: String(c.created_at || ''),
        })),
        projects: (projectsRes.data || []).map((p) => ({
          id: Number(p.id),
          title: String(p.title),
          location: String(p.location),
          category: String(p.category),
          material: String(p.material),
          description: String(p.description),
          imageUrl: String(p.image_url),
          isRealPhoto: Boolean(p.is_real_photo),
        })),
        galleryImages: (galleryRes.data || []).map((g) => ({
          id: Number(g.id),
          title: String(g.title),
          description: String(g.description || ''),
          category: String(g.category),
          mediaUrl: String(g.media_url),
          storageProvider: String(g.storage_provider || 'seed'),
          published: Boolean(g.published),
          createdAt: String(g.created_at || ''),
        })),
        workshopVideos: (videosRes.data || []).map((v) => ({
          id: Number(v.id),
          title: String(v.title),
          description: String(v.description || ''),
          category: String(v.category),
          mediaUrl: String(v.media_url),
          thumbnailUrl: String(v.thumbnail_url || ''),
          storageProvider: String(v.storage_provider || 'seed'),
          published: Boolean(v.published),
          createdAt: String(v.created_at || ''),
        })),
        settings: getPublicSettings(settingsMap),
      });
      return;
    } catch {
      // Fall through to local DB
    }
  }

  const products = (
    db.prepare('SELECT * FROM products ORDER BY id DESC').all() as Record<string, unknown>[]
  ).map(formatProductRow);
  const categories = db
    .prepare(
      `SELECT id, slug, name, collection_group as collectionGroup, description, image_url as imageUrl, sort_order as sortOrder
       FROM categories ORDER BY sort_order ASC, id ASC`
    )
    .all();
  const enquiries = db
    .prepare(
      `SELECT id, customer_name as customerName, customer_phone as customerPhone, customer_email as customerEmail,
              product_id as productId, product_name as productName, required_product as requiredProduct,
              dimensions, material_preference as materialPreference, quantity, reference_image_url as referenceImageUrl,
              notes, enquiry_type as enquiryType, status, created_at as createdAt
       FROM enquiries ORDER BY id DESC`
    )
    .all();

  const rawBookings = db
    .prepare('SELECT * FROM bookings ORDER BY id DESC')
    .all() as Record<string, unknown>[];
  const getBookingDelivery = db.prepare('SELECT * FROM delivery_details WHERE booking_id = ? LIMIT 1');
  const bookings = rawBookings.map((b) =>
    formatSupabaseBooking(b, getBookingDelivery.get(Number(b.id)) as Record<string, unknown> | undefined)
  );

  const rawOrders = db
    .prepare('SELECT * FROM orders ORDER BY id DESC')
    .all() as Record<string, unknown>[];
  const getItems = db.prepare(
    `SELECT id, product_id as productId, product_name as productName, image_url as imageUrl,
            dimensions, unit_price_inr as unitPriceInr, quantity, selected_options as selectedOptions
     FROM order_items WHERE order_id = ?`
  );
  const getOrderDelivery = db.prepare('SELECT * FROM delivery_details WHERE order_id = ? LIMIT 1');

  const orders = rawOrders.map((o) => {
    const deliv = getOrderDelivery.get(Number(o.id)) as Record<string, unknown> | undefined;
    return {
      id: Number(o.id),
      orderNumber: String(o.order_number),
      customerName: String(o.customer_name),
      customerPhone: String(o.customer_phone),
      customerEmail: String(o.customer_email || ''),
      deliveryAddress: String(o.delivery_address),
      city: String(o.city),
      pincode: String(o.pincode),
      paymentMethod: String(o.payment_method),
      paymentStatus: String(o.payment_status),
      orderStatus: normalizeWorkflowStatus(o.order_status),
      subtotalInr: Number(o.subtotal_inr),
      deliveryInr: Number(o.delivery_inr),
      totalInr: Number(o.total_inr),
      createdAt: String(o.created_at),
      items: getItems.all(Number(o.id)),
      delivery: formatSupabaseDelivery(deliv || null),
    };
  });
  const customers = db
    .prepare(
      `SELECT id, name, email, phone, address, city, created_at as createdAt
       FROM users WHERE role = 'CUSTOMER' ORDER BY id DESC`
    )
    .all();
  const projects = db
    .prepare(
      `SELECT id, title, location, category, material, description, image_url as imageUrl, is_real_photo as isRealPhoto
       FROM projects ORDER BY id DESC`
    )
    .all();
  const galleryImages = (
    db
      .prepare(
        `SELECT id, title, description, category, media_url as mediaUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM gallery_images ORDER BY id DESC`
      )
      .all() as Record<string, unknown>[]
  ).map((r) => ({ ...r, published: Boolean(r.published) }));
  const workshopVideos = (
    db
      .prepare(
        `SELECT id, title, description, category, media_url as mediaUrl, thumbnail_url as thumbnailUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM workshop_videos ORDER BY id DESC`
      )
      .all() as Record<string, unknown>[]
  ).map((r) => ({ ...r, published: Boolean(r.published) }));

  res.json({
    supabaseStatus,
    dataSource: 'local',
    products,
    categories,
    enquiries,
    bookings,
    orders,
    customers,
    projects,
    galleryImages,
    workshopVideos,
    settings: getPublicSettings(),
  });
});

app.post(
  '/api/admin/upload',
  requireAdmin,
  upload.single('image'),
  async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Please select an image file (JPG, PNG, WebP).' });
        return;
      }
      const cloudUrl = await uploadToCloudinaryIfConfigured(req.file.path);
      if (isServerlessRuntime && !cloudUrl) {
        res.status(400).json({
          error:
            'Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Netlify Environment Variables for permanent image uploads on serverless hosting.',
        });
        return;
      }
      const imageUrl = cloudUrl || `/uploads/${req.file.filename}`;
      res.status(201).json({ imageUrl, storage: cloudUrl ? 'cloudinary' : 'local' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Image upload failed.';
      res.status(400).json({ error: message });
    }
  }
);

app.post('/api/admin/products', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const body = req.body ?? {};
  const name = String(body.name || '').trim();
  const categorySlug = String(body.categorySlug || '').trim();
  const collectionGroup = String(body.collectionGroup || 'STEEL').toUpperCase();
  const productType = String(body.productType || 'Custom').trim();
  const material = String(body.material || '').trim();
  const designStyle = String(body.designStyle || 'Custom Design').trim();
  const description = String(body.description || '').trim();
  const pricingType = body.pricingType === 'FIXED' ? 'FIXED' : 'QUOTE';
  const priceInr =
    pricingType === 'FIXED' && Number(body.priceInr) > 0
      ? Math.round(Number(body.priceInr))
      : null;
  const imageUrl = sanitizeImageUrl(String(body.imageUrl || ''));
  const isFeatured = body.isFeatured ? 1 : 0;
  const isRealPhoto = body.isRealPhoto ? 1 : 0;
  const inStock = body.inStock === false ? 0 : 1;

  if (!name || !categorySlug || !material || !description || !imageUrl) {
    res.status(400).json({
      error: 'Product name, category, material, description, and valid image are required.',
    });
    return;
  }
  if (!['STEEL', 'IRON', 'ADDITIONAL'].includes(collectionGroup)) {
    res.status(400).json({ error: 'Collection group must be STEEL, IRON, or ADDITIONAL.' });
    return;
  }
  if (pricingType === 'FIXED' && !priceInr) {
    res.status(400).json({ error: 'Enter a valid INR price for fixed-price products.' });
    return;
  }

  const optionsArray = Array.isArray(body.customizationOptions)
    ? body.customizationOptions.map((o: unknown) => String(o).trim()).filter(Boolean)
    : [];

  const uniqueSlug = `${slugify(name)}-${Date.now().toString().slice(-4)}`;

  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const { data, error } = await client
      .from('products')
      .insert({
        slug: uniqueSlug,
        name,
        category_slug: categorySlug,
        collection_group: collectionGroup,
        product_type: productType,
        material,
        design_style: designStyle,
        description,
        pricing_type: pricingType,
        price_inr: priceInr,
        customization_options: optionsArray,
        image_url: imageUrl,
        gallery_urls: [imageUrl],
        is_featured: Boolean(isFeatured),
        is_real_photo: Boolean(isRealPhoto),
        in_stock: Boolean(inStock),
      })
      .select('*')
      .single();
    if (!error && data) {
      res.status(201).json({ product: formatSupabaseProduct(data) });
      return;
    }
  }

  const info = db
    .prepare(
      `INSERT INTO products (
        slug, name, category_slug, collection_group, product_type, material,
        design_style, description, pricing_type, price_inr, customization_options,
        image_url, gallery_urls, is_featured, is_real_photo, in_stock
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      uniqueSlug,
      name,
      categorySlug,
      collectionGroup,
      productType,
      material,
      designStyle,
      description,
      pricingType,
      priceInr,
      JSON.stringify(optionsArray),
      imageUrl,
      JSON.stringify([imageUrl]),
      isFeatured,
      isRealPhoto,
      inStock
    );

  const created = db
    .prepare('SELECT * FROM products WHERE id = ?')
    .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
  res.status(201).json({ product: formatProductRow(created) });
});

app.put('/api/admin/products/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const body = req.body ?? {};
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);

  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const { data: existing } = await client.from('products').select('*').eq('id', id).maybeSingle();
    if (existing) {
      const pricingType = body.pricingType === 'FIXED' ? 'FIXED' : 'QUOTE';
      const priceInr =
        pricingType === 'FIXED' && Number(body.priceInr) > 0
          ? Math.round(Number(body.priceInr))
          : null;
      if (pricingType === 'FIXED' && !priceInr) {
        res.status(400).json({ error: 'Fixed-price products require a positive INR price.' });
        return;
      }
      const { data: updated, error } = await client
        .from('products')
        .update({
          name: String(body.name ?? existing.name).trim(),
          category_slug: String(body.categorySlug ?? existing.category_slug).trim(),
          collection_group: String(body.collectionGroup ?? existing.collection_group).toUpperCase(),
          product_type: String(body.productType ?? existing.product_type).trim(),
          material: String(body.material ?? existing.material).trim(),
          design_style: String(body.designStyle ?? existing.design_style).trim(),
          description: String(body.description ?? existing.description).trim(),
          pricing_type: pricingType,
          price_inr: priceInr,
          customization_options: Array.isArray(body.customizationOptions)
            ? body.customizationOptions.map((o: unknown) => String(o).trim()).filter(Boolean)
            : existing.customization_options,
          image_url:
            sanitizeImageUrl(String(body.imageUrl ?? existing.image_url)) ||
            String(existing.image_url),
          is_featured:
            body.isFeatured !== undefined ? Boolean(body.isFeatured) : Boolean(existing.is_featured),
          is_real_photo:
            body.isRealPhoto !== undefined ? Boolean(body.isRealPhoto) : Boolean(existing.is_real_photo),
          in_stock: body.inStock !== undefined ? Boolean(body.inStock) : Boolean(existing.in_stock),
        })
        .eq('id', id)
        .select('*')
        .single();
      if (!error && updated) {
        res.json({ product: formatSupabaseProduct(updated) });
        return;
      }
    }
  }

  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }

  const name = String(body.name ?? existing.name).trim();
  const categorySlug = String(body.categorySlug ?? existing.category_slug).trim();
  const collectionGroup = String(
    body.collectionGroup ?? existing.collection_group
  ).toUpperCase();
  const productType = String(body.productType ?? existing.product_type).trim();
  const material = String(body.material ?? existing.material).trim();
  const designStyle = String(body.designStyle ?? existing.design_style).trim();
  const description = String(body.description ?? existing.description).trim();
  const pricingType = body.pricingType === 'FIXED' ? 'FIXED' : 'QUOTE';
  const priceInr =
    pricingType === 'FIXED' && Number(body.priceInr) > 0
      ? Math.round(Number(body.priceInr))
      : null;
  const imageUrl =
    sanitizeImageUrl(String(body.imageUrl ?? existing.image_url)) ||
    String(existing.image_url);
  const isFeatured =
    body.isFeatured !== undefined ? (body.isFeatured ? 1 : 0) : Number(existing.is_featured);
  const isRealPhoto =
    body.isRealPhoto !== undefined ? (body.isRealPhoto ? 1 : 0) : Number(existing.is_real_photo);
  const inStock =
    body.inStock !== undefined ? (body.inStock ? 1 : 0) : Number(existing.in_stock);

  if (pricingType === 'FIXED' && !priceInr) {
    res.status(400).json({ error: 'Fixed-price products require a positive INR price.' });
    return;
  }

  const customizationOptions = Array.isArray(body.customizationOptions)
    ? JSON.stringify(
        body.customizationOptions.map((o: unknown) => String(o).trim()).filter(Boolean)
      )
    : String(existing.customization_options);

  db.prepare(
    `UPDATE products SET
      name = ?, category_slug = ?, collection_group = ?, product_type = ?,
      material = ?, design_style = ?, description = ?, pricing_type = ?,
      price_inr = ?, customization_options = ?, image_url = ?,
      is_featured = ?, is_real_photo = ?, in_stock = ?
     WHERE id = ?`
  ).run(
    name,
    categorySlug,
    collectionGroup,
    productType,
    material,
    designStyle,
    description,
    pricingType,
    priceInr,
    customizationOptions,
    imageUrl,
    isFeatured,
    isRealPhoto,
    inStock,
    id
  );

  const updated = db
    .prepare('SELECT * FROM products WHERE id = ?')
    .get(id) as Record<string, unknown>;
  res.json({ product: formatProductRow(updated) });
});

app.delete('/api/admin/products/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    await client.from('products').delete().eq('id', id);
  }
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ deleted: true });
});

app.post('/api/admin/categories', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { name, collectionGroup, description, imageUrl } = req.body ?? {};
  const cleanName = String(name || '').trim();
  const group = String(collectionGroup || 'ADDITIONAL').toUpperCase();
  const cleanDesc = String(description || '').trim();
  const cleanImg =
    sanitizeImageUrl(String(imageUrl || '')) ||
    '/assets/aistudio/IMG_0835.JPG_f7b84c3a.jpeg';

  if (!cleanName || !cleanDesc || !['STEEL', 'IRON', 'ADDITIONAL'].includes(group)) {
    res.status(400).json({ error: 'Category name, valid group, and description are required.' });
    return;
  }

  const slug = slugify(cleanName);
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const { data: created, error } = await client
      .from('categories')
      .insert({
        slug,
        name: cleanName,
        collection_group: group,
        description: cleanDesc,
        image_url: cleanImg,
        sort_order: 10,
      })
      .select('*')
      .single();
    if (!error && created) {
      res.status(201).json({
        category: {
          id: Number(created.id),
          slug: String(created.slug),
          name: cleanName,
          collectionGroup: group,
          description: cleanDesc,
          imageUrl: cleanImg,
          sortOrder: 10,
        },
      });
      return;
    }
  }

  const existing = db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug);
  if (existing) {
    res.status(409).json({ error: 'A category with a similar name already exists.' });
    return;
  }

  const info = db
    .prepare(
      `INSERT INTO categories (slug, name, collection_group, description, image_url, sort_order)
       VALUES (?, ?, ?, ?, ?, 10)`
    )
    .run(slug, cleanName, group, cleanDesc, cleanImg);

  res.status(201).json({
    category: {
      id: Number(info.lastInsertRowid),
      slug,
      name: cleanName,
      collectionGroup: group,
      description: cleanDesc,
      imageUrl: cleanImg,
      sortOrder: 10,
    },
  });
});

app.delete('/api/admin/categories/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    await client.from('categories').delete().eq('id', id);
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.json({ deleted: true });
});

app.post('/api/admin/projects', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { title, location, category, material, description, imageUrl, isRealPhoto } =
    req.body ?? {};
  const cleanTitle = String(title || '').trim();
  const cleanLoc = String(location || 'Sundargarh, Odisha').trim();
  const cleanCat = String(category || 'Custom Fabrication').trim();
  const cleanMat = String(material || 'Steel & Iron').trim();
  const cleanDesc = String(description || '').trim();
  const cleanImg = sanitizeImageUrl(String(imageUrl || ''));

  if (!cleanTitle || !cleanDesc || !cleanImg) {
    res.status(400).json({ error: 'Project title, description, and valid image are required.' });
    return;
  }

  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const { data: created, error } = await client
      .from('projects')
      .insert({
        title: cleanTitle,
        location: cleanLoc,
        category: cleanCat,
        material: cleanMat,
        description: cleanDesc,
        image_url: cleanImg,
        is_real_photo: Boolean(isRealPhoto),
      })
      .select('*')
      .single();
    if (!error && created) {
      res.status(201).json({
        project: {
          id: Number(created.id),
          title: cleanTitle,
          location: cleanLoc,
          category: cleanCat,
          material: cleanMat,
          description: cleanDesc,
          imageUrl: cleanImg,
          isRealPhoto: Boolean(isRealPhoto),
        },
      });
      return;
    }
  }

  const info = db
    .prepare(
      `INSERT INTO projects (title, location, category, material, description, image_url, is_real_photo)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .run(cleanTitle, cleanLoc, cleanCat, cleanMat, cleanDesc, cleanImg, isRealPhoto ? 1 : 0);

  res.status(201).json({
    project: {
      id: Number(info.lastInsertRowid),
      title: cleanTitle,
      location: cleanLoc,
      category: cleanCat,
      material: cleanMat,
      description: cleanDesc,
      imageUrl: cleanImg,
      isRealPhoto: Boolean(isRealPhoto),
    },
  });
});

app.patch('/api/admin/enquiries/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const status = String(req.body?.status || '').toUpperCase();
  if (!['NEW', 'CONTACTED', 'QUOTED', 'CLOSED'].includes(status)) {
    res.status(400).json({ error: 'Invalid enquiry status.' });
    return;
  }
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    await client.from('enquiries').update({ status }).eq('id', id);
  }
  db.prepare('UPDATE enquiries SET status = ? WHERE id = ?').run(status, id);
  res.json({ updated: true, status });
});

app.patch('/api/admin/bookings/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const body = req.body ?? {};
  const bookingStatus = body.bookingStatus ? normalizeWorkflowStatus(body.bookingStatus) : undefined;
  const deliveryStatus = body.deliveryStatus ? normalizeWorkflowStatus(body.deliveryStatus) : undefined;
  const estimatedPriceInr =
    body.estimatedPriceInr !== undefined && body.estimatedPriceInr !== null && body.estimatedPriceInr !== ''
      ? Math.max(0, Math.round(Number(body.estimatedPriceInr)))
      : undefined;
  const expectedDeliveryDate =
    body.expectedDeliveryDate !== undefined ? String(body.expectedDeliveryDate || '').trim() : undefined;
  const actualDeliveryDate =
    body.actualDeliveryDate !== undefined ? String(body.actualDeliveryDate || '').trim() : undefined;
  const trackingNumber =
    body.trackingNumber !== undefined ? String(body.trackingNumber || '').trim() : undefined;
  const carrierOrDriver =
    body.carrierOrDriver !== undefined ? String(body.carrierOrDriver || '').trim() : undefined;
  const deliveryNotes =
    body.deliveryNotes !== undefined ? String(body.deliveryNotes || '').trim() : undefined;

  if (bookingStatus && !ALLOWED_WORKFLOW_STATUSES.has(bookingStatus)) {
    res.status(400).json({ error: 'Invalid booking status.' });
    return;
  }

  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const bkUpdate: Record<string, unknown> = {};
    if (bookingStatus) bkUpdate.booking_status = bookingStatus;
    if (estimatedPriceInr !== undefined) bkUpdate.estimated_price_inr = estimatedPriceInr;
    if (Object.keys(bkUpdate).length > 0) {
      await client.from('bookings').update(bkUpdate).eq('id', id);
    }

    const delivUpdate: Record<string, unknown> = {};
    if (deliveryStatus) delivUpdate.delivery_status = deliveryStatus;
    else if (bookingStatus) delivUpdate.delivery_status = bookingStatus;
    if (expectedDeliveryDate !== undefined) {
      delivUpdate.expected_delivery_date = expectedDeliveryDate || null;
    }
    if (actualDeliveryDate !== undefined) {
      delivUpdate.actual_delivery_date = actualDeliveryDate || null;
    }
    if (trackingNumber !== undefined) delivUpdate.tracking_number = trackingNumber;
    if (carrierOrDriver !== undefined) delivUpdate.carrier_or_driver = carrierOrDriver;
    if (deliveryNotes !== undefined) delivUpdate.delivery_notes = deliveryNotes;

    if (Object.keys(delivUpdate).length > 0) {
      const { data: existingDeliv } = await client
        .from('delivery_details')
        .select('id')
        .eq('booking_id', id)
        .maybeSingle();

      if (existingDeliv) {
        await client.from('delivery_details').update(delivUpdate).eq('id', existingDeliv.id);
      } else {
        const { data: bk } = await client.from('bookings').select('*').eq('id', id).maybeSingle();
        if (bk) {
          await client.from('delivery_details').insert({
            booking_id: id,
            customer_id: bk.customer_id,
            auth_user_id: bk.auth_user_id,
            recipient_name: bk.customer_name,
            recipient_phone: bk.customer_phone,
            address_line: bk.delivery_address,
            city: bk.city,
            pincode: bk.pincode,
            ...delivUpdate,
          });
        }
      }
    }
  }

  const localBk = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (localBk) {
    if (bookingStatus) {
      db.prepare(`UPDATE bookings SET booking_status = ?, updated_at = datetime('now') WHERE id = ?`).run(
        bookingStatus,
        id
      );
    }
    if (estimatedPriceInr !== undefined) {
      db.prepare(`UPDATE bookings SET estimated_price_inr = ?, updated_at = datetime('now') WHERE id = ?`).run(
        estimatedPriceInr,
        id
      );
    }
    const existingLocalDeliv = db
      .prepare('SELECT id FROM delivery_details WHERE booking_id = ?')
      .get(id) as { id: number } | undefined;
    const nextDelivStatus = deliveryStatus || bookingStatus || String(localBk.booking_status);
    if (existingLocalDeliv) {
      db.prepare(
        `UPDATE delivery_details
         SET delivery_status = COALESCE(?, delivery_status),
             expected_delivery_date = COALESCE(?, expected_delivery_date),
             actual_delivery_date = COALESCE(?, actual_delivery_date),
             tracking_number = COALESCE(?, tracking_number),
             carrier_or_driver = COALESCE(?, carrier_or_driver),
             delivery_notes = COALESCE(?, delivery_notes),
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        nextDelivStatus,
        expectedDeliveryDate ?? null,
        actualDeliveryDate ?? null,
        trackingNumber ?? null,
        carrierOrDriver ?? null,
        deliveryNotes ?? null,
        existingLocalDeliv.id
      );
    }
  }

  res.json({ updated: true });
});

app.patch('/api/admin/orders/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const body = req.body ?? {};
  const orderStatus = body.orderStatus ? normalizeWorkflowStatus(body.orderStatus) : undefined;
  const paymentStatus = body.paymentStatus ? String(body.paymentStatus).toUpperCase() : undefined;
  const deliveryStatus = body.deliveryStatus ? normalizeWorkflowStatus(body.deliveryStatus) : undefined;
  const expectedDeliveryDate =
    body.expectedDeliveryDate !== undefined ? String(body.expectedDeliveryDate || '').trim() : undefined;
  const actualDeliveryDate =
    body.actualDeliveryDate !== undefined ? String(body.actualDeliveryDate || '').trim() : undefined;
  const trackingNumber =
    body.trackingNumber !== undefined ? String(body.trackingNumber || '').trim() : undefined;
  const carrierOrDriver =
    body.carrierOrDriver !== undefined ? String(body.carrierOrDriver || '').trim() : undefined;
  const deliveryNotes =
    body.deliveryNotes !== undefined ? String(body.deliveryNotes || '').trim() : undefined;

  if (orderStatus && !ALLOWED_WORKFLOW_STATUSES.has(orderStatus)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }

  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const orderUpdate: Record<string, unknown> = {};
    if (orderStatus) orderUpdate.order_status = orderStatus;
    if (paymentStatus && ['PENDING', 'PAID', 'FAILED', 'REFUNDED'].includes(paymentStatus)) {
      orderUpdate.payment_status = paymentStatus;
      await client
        .from('payments')
        .update({
          payment_status: paymentStatus,
          paid_at: paymentStatus === 'PAID' ? new Date().toISOString() : null,
        })
        .eq('order_id', id);
    }
    if (Object.keys(orderUpdate).length > 0) {
      await client.from('orders').update(orderUpdate).eq('id', id);
    }

    const delivUpdate: Record<string, unknown> = {};
    if (deliveryStatus) delivUpdate.delivery_status = deliveryStatus;
    else if (orderStatus) delivUpdate.delivery_status = orderStatus;
    if (expectedDeliveryDate !== undefined) {
      delivUpdate.expected_delivery_date = expectedDeliveryDate || null;
    }
    if (actualDeliveryDate !== undefined) {
      delivUpdate.actual_delivery_date = actualDeliveryDate || null;
    }
    if (trackingNumber !== undefined) delivUpdate.tracking_number = trackingNumber;
    if (carrierOrDriver !== undefined) delivUpdate.carrier_or_driver = carrierOrDriver;
    if (deliveryNotes !== undefined) delivUpdate.delivery_notes = deliveryNotes;

    if (Object.keys(delivUpdate).length > 0) {
      const { data: existingDeliv } = await client
        .from('delivery_details')
        .select('id')
        .eq('order_id', id)
        .maybeSingle();
      if (existingDeliv) {
        await client.from('delivery_details').update(delivUpdate).eq('id', existingDeliv.id);
      } else {
        const { data: ord } = await client.from('orders').select('*').eq('id', id).maybeSingle();
        if (ord) {
          await client.from('delivery_details').insert({
            order_id: id,
            customer_id: ord.customer_id,
            auth_user_id: ord.auth_user_id,
            recipient_name: ord.customer_name,
            recipient_phone: ord.customer_phone,
            address_line: ord.delivery_address,
            city: ord.city,
            pincode: ord.pincode,
            ...delivUpdate,
          });
        }
      }
    }
  }

  const localOrd = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (localOrd) {
    if (orderStatus) {
      db.prepare(`UPDATE orders SET order_status = ?, updated_at = datetime('now') WHERE id = ?`).run(
        orderStatus,
        id
      );
    }
    if (paymentStatus && ['PENDING', 'PAID', 'FAILED', 'REFUNDED'].includes(paymentStatus)) {
      db.prepare('UPDATE orders SET payment_status = ? WHERE id = ?').run(paymentStatus, id);
      db.prepare('UPDATE payments SET payment_status = ? WHERE order_id = ?').run(paymentStatus, id);
    }
    const existingLocalDeliv = db
      .prepare('SELECT id FROM delivery_details WHERE order_id = ?')
      .get(id) as { id: number } | undefined;
    const nextDelivStatus = deliveryStatus || orderStatus || normalizeWorkflowStatus(localOrd.order_status);
    if (existingLocalDeliv) {
      db.prepare(
        `UPDATE delivery_details
         SET delivery_status = COALESCE(?, delivery_status),
             expected_delivery_date = COALESCE(?, expected_delivery_date),
             actual_delivery_date = COALESCE(?, actual_delivery_date),
             tracking_number = COALESCE(?, tracking_number),
             carrier_or_driver = COALESCE(?, carrier_or_driver),
             delivery_notes = COALESCE(?, delivery_notes),
             updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        nextDelivStatus,
        expectedDeliveryDate ?? null,
        actualDeliveryDate ?? null,
        trackingNumber ?? null,
        carrierOrDriver ?? null,
        deliveryNotes ?? null,
        existingLocalDeliv.id
      );
    }
  }

  res.json({ updated: true });
});

app.put('/api/admin/settings', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const body = req.body ?? {};
  const allowedKeys = [
    'businessName',
    'address',
    'phone1',
    'phone2',
    'openingHours',
    'instagramUrl',
    'facebookUrl',
    'additionalServicesSummary',
  ];

  const upsert = db.prepare(
    `INSERT INTO site_settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );

  const updates: { key: string; value: string }[] = [];
  for (const key of allowedKeys) {
    if (body[key] !== undefined) {
      let val = String(body[key]).trim();
      if ((key === 'instagramUrl' || key === 'facebookUrl') && val) {
        val = sanitizeImageUrl(val);
      }
      upsert.run(key, val);
      updates.push({ key, value: val });
    }
  }

  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase') && updates.length > 0) {
    await client.from('site_settings').upsert(updates, { onConflict: 'key' });
  }

  res.json({ settings: getPublicSettings() });
});

// ---------- ADMIN GALLERY & VIDEO MANAGEMENT ----------

const ALLOWED_GALLERY_CATEGORIES = new Set([
  'Steel Gates',
  'Iron Gates',
  'Steel Grills',
  'Iron Grills',
  'Steel Swings / Jhula',
  'Railings',
  'Steel Furniture',
  'Other Fabrication Work',
]);

const ALLOWED_VIDEO_CATEGORIES = new Set([
  'Steel Gate Manufacturing',
  'Iron Gate Making',
  'Steel Grill Welding',
  'Iron Grill Making',
  'Steel Swing/Jhula Manufacturing',
  'Railing Fabrication',
  'Steel Furniture Making',
  'Metal Cutting',
  'Welding Process',
  'Grinding and Finishing',
  'Painting and Final Product Finishing',
  'Completed Fabrication Products',
]);

app.get('/api/admin/gallery', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { ready, client } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client) {
    const { data, error } = await client
      .from('gallery_images')
      .select('*')
      .order('id', { ascending: false });
    if (!error && data && data.length > 0) {
      res.json({
        images: data.map((r) => ({
          id: Number(r.id),
          title: String(r.title),
          description: String(r.description || ''),
          category: String(r.category),
          mediaUrl: String(r.media_url),
          storageProvider: String(r.storage_provider || 'seed'),
          published: Boolean(r.published),
          createdAt: String(r.created_at || ''),
        })),
      });
      return;
    }
  }

  const rows = db
    .prepare(
      `SELECT id, title, description, category, media_url as mediaUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM gallery_images ORDER BY id DESC`
    )
    .all() as Record<string, unknown>[];
  res.json({ images: rows.map((r) => ({ ...r, published: Boolean(r.published) })) });
});

app.post(
  '/api/admin/gallery/upload',
  requireAdmin,
  upload.array('images', 20),
  async (req, res) => {
    try {
      const files = req.files as Express.Multer.File[] | undefined;
      if (!files || files.length === 0) {
        res.status(400).json({ error: 'Select at least one JPG, PNG, or WebP image.' });
        return;
      }

      const uploaded: { mediaUrl: string; storageProvider: 'cloudinary' | 'local'; originalName: string }[] = [];
      for (const file of files) {
        const cloudUrl = await uploadToCloudinaryIfConfigured(file.path, 'image');
        if (isServerlessRuntime && !cloudUrl) {
          res.status(400).json({
            error:
              'Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Netlify Environment Variables for permanent gallery image uploads.',
          });
          return;
        }
        uploaded.push({
          mediaUrl: cloudUrl || `/uploads/${file.filename}`,
          storageProvider: cloudUrl ? 'cloudinary' : 'local',
          originalName: file.originalname,
        });
      }

      res.status(201).json({ files: uploaded });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gallery image upload failed.';
      res.status(400).json({ error: msg });
    }
  }
);

app.post('/api/admin/gallery', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const body = req.body ?? {};
  const itemsInput = Array.isArray(body.items) ? body.items : [body];
  if (itemsInput.length === 0) {
    res.status(400).json({ error: 'No gallery items provided.' });
    return;
  }

  const normalizedItems: {
    title: string;
    description: string;
    category: string;
    mediaUrl: string;
    storageProvider: string;
    published: boolean;
  }[] = [];

  for (const item of itemsInput) {
    const title = String(item.title || '').trim();
    const description = String(item.description || '').trim();
    const category = String(item.category || '').trim();
    const mediaUrl = sanitizeImageUrl(String(item.mediaUrl || ''));
    const storageProvider = item.storageProvider === 'cloudinary' ? 'cloudinary' : 'local';
    const published = item.published !== false;

    if (!title || !mediaUrl || !ALLOWED_GALLERY_CATEGORIES.has(category)) {
      res.status(400).json({
        error: 'Each gallery image requires a title, valid category, and uploaded image URL.',
      });
      return;
    }
    normalizedItems.push({ title, description, category, mediaUrl, storageProvider, published });
  }

  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const { data, error } = await client
      .from('gallery_images')
      .insert(
        normalizedItems.map((it) => ({
          title: it.title,
          description: it.description,
          category: it.category,
          media_url: it.mediaUrl,
          storage_provider: it.storageProvider,
          published: it.published,
        }))
      )
      .select('*');
    if (!error && data) {
      res.status(201).json({
        images: data.map((r) => ({
          id: Number(r.id),
          title: String(r.title),
          description: String(r.description || ''),
          category: String(r.category),
          mediaUrl: String(r.media_url),
          storageProvider: String(r.storage_provider || 'local'),
          published: Boolean(r.published),
          createdAt: String(r.created_at || ''),
        })),
      });
      return;
    }
  }

  const insert = db.prepare(
    `INSERT INTO gallery_images (title, description, category, media_url, storage_provider, published)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const createdIds: number[] = [];
  for (const it of normalizedItems) {
    const info = insert.run(
      it.title,
      it.description,
      it.category,
      it.mediaUrl,
      it.storageProvider,
      it.published ? 1 : 0
    );
    createdIds.push(Number(info.lastInsertRowid));
  }

  const placeholders = createdIds.map(() => '?').join(',');
  const created = db
    .prepare(
      `SELECT id, title, description, category, media_url as mediaUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM gallery_images WHERE id IN (${placeholders}) ORDER BY id DESC`
    )
    .all(...createdIds) as Record<string, unknown>[];

  res.status(201).json({
    images: created.map((r) => ({ ...r, published: Boolean(r.published) })),
  });
});

app.put('/api/admin/gallery/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const body = req.body ?? {};
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);

  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const { data: existing } = await client.from('gallery_images').select('*').eq('id', id).maybeSingle();
    if (existing) {
      const title = String(body.title ?? existing.title).trim();
      const description = String(body.description ?? existing.description ?? '').trim();
      const category = String(body.category ?? existing.category).trim();
      const mediaUrl =
        sanitizeImageUrl(String(body.mediaUrl ?? existing.media_url)) ||
        String(existing.media_url);
      const published =
        body.published !== undefined ? Boolean(body.published) : Boolean(existing.published);
      if (!title || !ALLOWED_GALLERY_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Valid title and gallery category are required.' });
        return;
      }
      const { data: updated, error } = await client
        .from('gallery_images')
        .update({ title, description, category, media_url: mediaUrl, published })
        .eq('id', id)
        .select('*')
        .single();
      if (!error && updated) {
        res.json({
          image: {
            id: Number(updated.id),
            title: String(updated.title),
            description: String(updated.description || ''),
            category: String(updated.category),
            mediaUrl: String(updated.media_url),
            storageProvider: String(updated.storage_provider || 'seed'),
            published: Boolean(updated.published),
            createdAt: String(updated.created_at || ''),
          },
        });
        return;
      }
    }
  }

  const existing = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Gallery image not found.' });
    return;
  }

  const title = String(body.title ?? existing.title).trim();
  const description = String(body.description ?? existing.description).trim();
  const category = String(body.category ?? existing.category).trim();
  const mediaUrl =
    sanitizeImageUrl(String(body.mediaUrl ?? existing.media_url)) ||
    String(existing.media_url);
  const published =
    body.published !== undefined ? (body.published ? 1 : 0) : Number(existing.published);

  if (!title || !ALLOWED_GALLERY_CATEGORIES.has(category)) {
    res.status(400).json({ error: 'Valid title and gallery category are required.' });
    return;
  }

  db.prepare(
    `UPDATE gallery_images SET title = ?, description = ?, category = ?, media_url = ?, published = ?
     WHERE id = ?`
  ).run(title, description, category, mediaUrl, published, id);

  const updated = db
    .prepare(
      `SELECT id, title, description, category, media_url as mediaUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM gallery_images WHERE id = ?`
    )
    .get(id) as Record<string, unknown>;

  res.json({ image: { ...updated, published: Boolean(updated.published) } });
});

app.delete('/api/admin/gallery/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    await client.from('gallery_images').delete().eq('id', id);
  }
  db.prepare('DELETE FROM gallery_images WHERE id = ?').run(id);
  res.json({ deleted: true });
});

app.get('/api/admin/videos', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { ready, client } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client) {
    const { data, error } = await client
      .from('workshop_videos')
      .select('*')
      .order('id', { ascending: false });
    if (!error && data && data.length > 0) {
      res.json({
        videos: data.map((r) => ({
          id: Number(r.id),
          title: String(r.title),
          description: String(r.description || ''),
          category: String(r.category),
          mediaUrl: String(r.media_url),
          thumbnailUrl: String(r.thumbnail_url || ''),
          storageProvider: String(r.storage_provider || 'seed'),
          published: Boolean(r.published),
          createdAt: String(r.created_at || ''),
        })),
      });
      return;
    }
  }

  const rows = db
    .prepare(
      `SELECT id, title, description, category, media_url as mediaUrl, thumbnail_url as thumbnailUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM workshop_videos ORDER BY id DESC`
    )
    .all() as Record<string, unknown>[];
  res.json({ videos: rows.map((r) => ({ ...r, published: Boolean(r.published) })) });
});

app.post(
  '/api/admin/videos/upload',
  requireAdmin,
  uploadVideo.fields([
    { name: 'videos', maxCount: 10 },
    { name: 'video', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const filesMap = req.files as
        | { [fieldname: string]: Express.Multer.File[] }
        | undefined;
      const allFiles = [
        ...(filesMap?.videos || []),
        ...(filesMap?.video || []),
      ];
      if (allFiles.length === 0) {
        res.status(400).json({ error: 'Select one or more video files (MP4, WebM, or MOV).' });
        return;
      }

      const uploaded: {
        mediaUrl: string;
        storageProvider: 'cloudinary' | 'local';
        originalName: string;
      }[] = [];

      for (const file of allFiles) {
        const cloudUrl = await uploadToCloudinaryIfConfigured(file.path, 'video');
        if (isServerlessRuntime && !cloudUrl) {
          res.status(400).json({
            error:
              'Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in Netlify Environment Variables for permanent workshop video uploads.',
          });
          return;
        }
        uploaded.push({
          mediaUrl: cloudUrl || `/uploads/${file.filename}`,
          storageProvider: cloudUrl ? 'cloudinary' : 'local',
          originalName: file.originalname,
        });
      }

      res.status(201).json({
        files: uploaded,
        mediaUrl: uploaded[0].mediaUrl,
        storageProvider: uploaded[0].storageProvider,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video upload failed.';
      res.status(400).json({ error: msg });
    }
  }
);

app.post('/api/admin/videos', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const body = req.body ?? {};
  const itemsInput = Array.isArray(body.items) ? body.items : [body];
  if (itemsInput.length === 0) {
    res.status(400).json({ error: 'No video items provided.' });
    return;
  }

  const normalizedItems: {
    title: string;
    description: string;
    category: string;
    mediaUrl: string;
    thumbnailUrl: string;
    storageProvider: string;
    published: boolean;
  }[] = [];

  for (const item of itemsInput) {
    const title = String(item.title || '').trim();
    const description = String(item.description || '').trim();
    const category = String(item.category || '').trim();
    const mediaUrl = sanitizeImageUrl(String(item.mediaUrl || ''));
    const thumbnailUrl = sanitizeImageUrl(String(item.thumbnailUrl || ''));
    const storageProvider = item.storageProvider === 'cloudinary' ? 'cloudinary' : 'local';
    const published = item.published !== false;

    if (!title || !mediaUrl || !ALLOWED_VIDEO_CATEGORIES.has(category)) {
      res.status(400).json({
        error: 'Each workshop video requires a title, valid category, and uploaded video URL.',
      });
      return;
    }

    normalizedItems.push({
      title,
      description,
      category,
      mediaUrl,
      thumbnailUrl,
      storageProvider,
      published,
    });
  }

  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const { data, error } = await client
      .from('workshop_videos')
      .insert(
        normalizedItems.map((it) => ({
          title: it.title,
          description: it.description,
          category: it.category,
          media_url: it.mediaUrl,
          thumbnail_url: it.thumbnailUrl,
          storage_provider: it.storageProvider,
          published: it.published,
        }))
      )
      .select('*');
    if (!error && data) {
      const mapped = data.map((r) => ({
        id: Number(r.id),
        title: String(r.title),
        description: String(r.description || ''),
        category: String(r.category),
        mediaUrl: String(r.media_url),
        thumbnailUrl: String(r.thumbnail_url || ''),
        storageProvider: String(r.storage_provider || 'local'),
        published: Boolean(r.published),
        createdAt: String(r.created_at || ''),
      }));
      res.status(201).json({ videos: mapped, video: mapped[0] });
      return;
    }
  }

  const insert = db.prepare(
    `INSERT INTO workshop_videos (title, description, category, media_url, thumbnail_url, storage_provider, published)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  const createdIds: number[] = [];
  for (const it of normalizedItems) {
    const info = insert.run(
      it.title,
      it.description,
      it.category,
      it.mediaUrl,
      it.thumbnailUrl,
      it.storageProvider,
      it.published ? 1 : 0
    );
    createdIds.push(Number(info.lastInsertRowid));
  }

  const placeholders = createdIds.map(() => '?').join(',');
  const created = db
    .prepare(
      `SELECT id, title, description, category, media_url as mediaUrl, thumbnail_url as thumbnailUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM workshop_videos WHERE id IN (${placeholders}) ORDER BY id DESC`
    )
    .all(...createdIds) as Record<string, unknown>[];

  const mapped = created.map((r) => ({ ...r, published: Boolean(r.published) }));
  res.status(201).json({
    videos: mapped,
    video: mapped[0],
  });
});

app.put('/api/admin/videos/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const body = req.body ?? {};
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);

  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    const { data: existing } = await client.from('workshop_videos').select('*').eq('id', id).maybeSingle();
    if (existing) {
      const title = String(body.title ?? existing.title).trim();
      const description = String(body.description ?? existing.description ?? '').trim();
      const category = String(body.category ?? existing.category).trim();
      const mediaUrl =
        sanitizeImageUrl(String(body.mediaUrl ?? existing.media_url)) ||
        String(existing.media_url);
      const thumbnailUrl =
        body.thumbnailUrl !== undefined
          ? sanitizeImageUrl(String(body.thumbnailUrl))
          : String(existing.thumbnail_url || '');
      const published =
        body.published !== undefined ? Boolean(body.published) : Boolean(existing.published);
      if (!title || !ALLOWED_VIDEO_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Valid title and video category are required.' });
        return;
      }
      const { data: updated, error } = await client
        .from('workshop_videos')
        .update({
          title,
          description,
          category,
          media_url: mediaUrl,
          thumbnail_url: thumbnailUrl,
          published,
        })
        .eq('id', id)
        .select('*')
        .single();
      if (!error && updated) {
        res.json({
          video: {
            id: Number(updated.id),
            title: String(updated.title),
            description: String(updated.description || ''),
            category: String(updated.category),
            mediaUrl: String(updated.media_url),
            thumbnailUrl: String(updated.thumbnail_url || ''),
            storageProvider: String(updated.storage_provider || 'seed'),
            published: Boolean(updated.published),
            createdAt: String(updated.created_at || ''),
          },
        });
        return;
      }
    }
  }

  const existing = db.prepare('SELECT * FROM workshop_videos WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Workshop video not found.' });
    return;
  }

  const title = String(body.title ?? existing.title).trim();
  const description = String(body.description ?? existing.description).trim();
  const category = String(body.category ?? existing.category).trim();
  const mediaUrl =
    sanitizeImageUrl(String(body.mediaUrl ?? existing.media_url)) ||
    String(existing.media_url);
  const thumbnailUrl =
    body.thumbnailUrl !== undefined
      ? sanitizeImageUrl(String(body.thumbnailUrl))
      : String(existing.thumbnail_url || '');
  const published =
    body.published !== undefined ? (body.published ? 1 : 0) : Number(existing.published);

  if (!title || !ALLOWED_VIDEO_CATEGORIES.has(category)) {
    res.status(400).json({ error: 'Valid title and video category are required.' });
    return;
  }

  db.prepare(
    `UPDATE workshop_videos SET title = ?, description = ?, category = ?, media_url = ?, thumbnail_url = ?, published = ?
     WHERE id = ?`
  ).run(title, description, category, mediaUrl, thumbnailUrl, published, id);

  const updated = db
    .prepare(
      `SELECT id, title, description, category, media_url as mediaUrl, thumbnail_url as thumbnailUrl, storage_provider as storageProvider, published, created_at as createdAt
       FROM workshop_videos WHERE id = ?`
    )
    .get(id) as Record<string, unknown>;

  res.json({ video: { ...updated, published: Boolean(updated.published) } });
});

app.delete('/api/admin/videos/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { ready, client, isService } = await getActiveSupabaseClient(req.auth?.accessToken);
  if (ready && client && (isService || req.auth?.authProvider === 'supabase')) {
    await client.from('workshop_videos').delete().eq('id', id);
  }
  db.prepare('DELETE FROM workshop_videos WHERE id = ?').run(id);
  res.json({ deleted: true });
});

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    if (err instanceof multer.MulterError || err.message) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
);

// ---------- VITE / STATIC SERVING ----------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vitePkg = 'vite';
    const { createServer: createViteServer } = (await import(
      vitePkg
    )) as typeof import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(path.resolve(process.cwd(), 'public')));
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RAZA FABRICATION server running on http://0.0.0.0:${PORT}`);
  });
}

if (!isServerlessRuntime) {
  startServer();
}
