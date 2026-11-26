import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseStatusInfo {
  configured: boolean;
  projectId: string;
  tablesReady: boolean;
  hasSecretKey: boolean;
  message: string;
}

export function getSupabaseEnv() {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
  const publishableKey = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const secretKey = (
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();

  let projectId = '';
  try {
    if (url) {
      projectId = new URL(url).hostname.split('.')[0] || '';
    }
  } catch {
    projectId = '';
  }

  return { url, publishableKey, secretKey, projectId };
}

export function isSupabaseConfigured(): boolean {
  const { url, publishableKey } = getSupabaseEnv();
  return Boolean(url && publishableKey);
}

export function getSupabasePublicClient(accessToken?: string): SupabaseClient | null {
  const { url, publishableKey } = getSupabaseEnv();
  if (!url || !publishableKey) return null;

  return createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: accessToken
      ? {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      : undefined,
  });
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const { url, secretKey } = getSupabaseEnv();
  if (!url || !secretKey) return null;

  return createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export async function verifySupabaseUserFromToken(token: string) {
  const client = getSupabasePublicClient();
  if (!client || !token) return null;
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export async function isSupabaseAdminUser(
  authUserId: string,
  accessToken?: string,
  email?: string,
  emailConfirmed = false
): Promise<boolean> {
  if (!authUserId) return false;
  const adminClient = getSupabaseAdminClient();
  const client = adminClient || getSupabasePublicClient(accessToken);
  if (!client) return false;

  const { data, error } = await client
    .from('admin_users')
    .select('id, is_active')
    .eq('auth_user_id', authUserId)
    .eq('is_active', true)
    .maybeSingle();

  if (!error && data?.is_active) {
    return true;
  }

  // Only when server secret key is present AND the user's Supabase email is confirmed:
  // 1) Bind pre-authorized admin_users row matching email (where auth_user_id IS NULL), or
  // 2) Auto-authorize verified ADMIN_EMAIL configured in server secrets.
  if (adminClient && email && emailConfirmed) {
    const cleanEmail = email.trim().toLowerCase();
    const { data: byEmail } = await adminClient
      .from('admin_users')
      .select('id, auth_user_id, is_active')
      .eq('email', cleanEmail)
      .eq('is_active', true)
      .maybeSingle();

    if (byEmail) {
      if (!byEmail.auth_user_id) {
        await adminClient
          .from('admin_users')
          .update({ auth_user_id: authUserId })
          .eq('id', byEmail.id);
      }
      return true;
    }

    const envAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (envAdminEmail && cleanEmail === envAdminEmail) {
      const { error: upsertErr } = await adminClient
        .from('admin_users')
        .upsert(
          {
            auth_user_id: authUserId,
            email: cleanEmail,
            full_name: 'RAZA FABRICATION Owner',
            role: 'ADMIN',
            is_active: true,
          },
          { onConflict: 'email' }
        );
      if (!upsertErr) return true;
    }
  }

  return false;
}

let cachedStatus: { value: SupabaseStatusInfo; checkedAt: number } | null = null;

export async function getSupabaseStatus(forceRefresh = false): Promise<SupabaseStatusInfo> {
  const { url, publishableKey, secretKey, projectId } = getSupabaseEnv();
  if (!url || !publishableKey) {
    return {
      configured: false,
      projectId: '',
      tablesReady: false,
      hasSecretKey: Boolean(secretKey),
      message: 'Supabase URL and publishable key are not configured.',
    };
  }

  const now = Date.now();
  if (!forceRefresh && cachedStatus && now - cachedStatus.checkedAt < 15_000) {
    return cachedStatus.value;
  }

  const client = getSupabaseAdminClient() || getSupabasePublicClient();
  let tablesReady = false;
  let message = 'Connected to Supabase.';

  if (client) {
    const requiredTables = ['admin_users', 'products', 'bookings', 'orders', 'delivery_details', 'customers'];
    let missingTable: string | null = null;
    for (const tbl of requiredTables) {
      const { error } = await client.from(tbl).select('id').limit(1);
      if (error && (error.code === 'PGRST205' || error.message.includes('schema cache'))) {
        missingTable = tbl;
        break;
      }
    }
    if (missingTable) {
      tablesReady = false;
      message = `Supabase connected (${projectId}), waiting for /supabase/schema.sql to be executed in SQL Editor (missing table: ${missingTable}).`;
    } else {
      tablesReady = true;
      message = secretKey
        ? `Supabase connected (${projectId}) with full PostgreSQL persistence & server secret key.`
        : `Supabase PostgreSQL tables ready (${projectId}). Add SUPABASE_SECRET_KEY in Secrets for server-side admin operations.`;
    }
  }

  const info: SupabaseStatusInfo = {
    configured: true,
    projectId,
    tablesReady,
    hasSecretKey: Boolean(secretKey),
    message,
  };
  cachedStatus = { value: info, checkedAt: now };
  return info;
}
