import type { SupabaseClient } from '@supabase/supabase-js';
import {
  getSupabaseAdminClient,
  getSupabasePublicClient,
  getSupabaseStatus,
} from './supabase.ts';

export const ALLOWED_WORKFLOW_STATUSES = new Set([
  'Pending',
  'Confirmed',
  'In Progress',
  'Completed',
  'Dispatched',
  'Delivered',
  'Cancelled',
]);

export function normalizeWorkflowStatus(status: unknown): string {
  const s = String(status || '').trim();
  if (ALLOWED_WORKFLOW_STATUSES.has(s)) return s;
  const upper = s.toUpperCase();
  if (upper === 'PLACED' || upper === 'PENDING') return 'Pending';
  if (upper === 'CONFIRMED') return 'Confirmed';
  if (upper === 'FABRICATING' || upper === 'IN PROGRESS' || upper === 'IN_PROGRESS') {
    return 'In Progress';
  }
  if (upper === 'READY' || upper === 'COMPLETED') return 'Completed';
  if (upper === 'DISPATCHED') return 'Dispatched';
  if (upper === 'DELIVERED') return 'Delivered';
  if (upper === 'CANCELLED') return 'Cancelled';
  return 'Pending';
}

export async function getActiveSupabaseClient(
  accessToken?: string
): Promise<{ ready: boolean; client: SupabaseClient | null; isService: boolean }> {
  const status = await getSupabaseStatus();
  if (!status.configured || !status.tablesReady) {
    return { ready: false, client: null, isService: false };
  }
  const adminClient = getSupabaseAdminClient();
  if (adminClient) {
    return { ready: true, client: adminClient, isService: true };
  }
  const publicClient = getSupabasePublicClient(accessToken);
  return { ready: Boolean(publicClient), client: publicClient, isService: false };
}

export function formatSupabaseProduct(row: Record<string, unknown>) {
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
    priceInr: row.price_inr !== null && row.price_inr !== undefined ? Number(row.price_inr) : null,
    customizationOptions: Array.isArray(row.customization_options)
      ? row.customization_options.map(String)
      : [],
    imageUrl: String(row.image_url),
    galleryUrls: Array.isArray(row.gallery_urls) ? row.gallery_urls.map(String) : [],
    isFeatured: Boolean(row.is_featured),
    isRealPhoto: Boolean(row.is_real_photo),
    inStock: Boolean(row.in_stock),
    createdAt: String(row.created_at || ''),
  };
}

export function formatSupabaseDelivery(row: Record<string, unknown> | null | undefined) {
  if (!row) return null;
  return {
    id: Number(row.id),
    orderId: row.order_id ? Number(row.order_id) : null,
    bookingId: row.booking_id ? Number(row.booking_id) : null,
    recipientName: String(row.recipient_name || ''),
    recipientPhone: String(row.recipient_phone || ''),
    addressLine: String(row.address_line || ''),
    city: String(row.city || ''),
    pincode: String(row.pincode || ''),
    expectedDeliveryDate: row.expected_delivery_date ? String(row.expected_delivery_date) : '',
    actualDeliveryDate: row.actual_delivery_date ? String(row.actual_delivery_date) : '',
    deliveryStatus: normalizeWorkflowStatus(row.delivery_status),
    trackingNumber: String(row.tracking_number || ''),
    carrierOrDriver: String(row.carrier_or_driver || ''),
    deliveryNotes: String(row.delivery_notes || ''),
    updatedAt: row.updated_at ? String(row.updated_at) : '',
  };
}

export function formatSupabaseBooking(
  row: Record<string, unknown>,
  deliveryRow?: Record<string, unknown> | null
) {
  return {
    id: Number(row.id),
    bookingCode: String(row.booking_code),
    customerId: row.customer_id ? Number(row.customer_id) : null,
    productId: row.product_id ? Number(row.product_id) : null,
    productName: String(row.product_name),
    dimensions: String(row.dimensions || ''),
    material: String(row.material || ''),
    quantity: Number(row.quantity || 1),
    estimatedPriceInr:
      row.estimated_price_inr !== null && row.estimated_price_inr !== undefined
        ? Number(row.estimated_price_inr)
        : null,
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    customerEmail: String(row.customer_email || ''),
    deliveryAddress: String(row.delivery_address),
    city: String(row.city || 'Sundargarh'),
    pincode: String(row.pincode || ''),
    bookingStatus: normalizeWorkflowStatus(row.booking_status),
    preferredDate: row.preferred_date ? String(row.preferred_date) : '',
    notes: String(row.notes || ''),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
    delivery: formatSupabaseDelivery(deliveryRow),
  };
}

export function formatSupabaseOrder(
  row: Record<string, unknown>,
  itemRows: Record<string, unknown>[],
  deliveryRow?: Record<string, unknown> | null
) {
  return {
    id: Number(row.id),
    orderNumber: String(row.order_number),
    customerId: row.customer_id ? Number(row.customer_id) : null,
    bookingId: row.booking_id ? Number(row.booking_id) : null,
    customerName: String(row.customer_name),
    customerPhone: String(row.customer_phone),
    customerEmail: String(row.customer_email || ''),
    deliveryAddress: String(row.delivery_address),
    city: String(row.city || ''),
    pincode: String(row.pincode || ''),
    paymentMethod: String(row.payment_method) as 'COD' | 'RAZORPAY',
    paymentStatus: String(row.payment_status) as 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED',
    orderStatus: normalizeWorkflowStatus(row.order_status),
    subtotalInr: Number(row.subtotal_inr || 0),
    deliveryInr: Number(row.delivery_inr || 0),
    totalInr: Number(row.total_inr || 0),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
    items: itemRows.map((i) => ({
      id: Number(i.id),
      productId: i.product_id ? Number(i.product_id) : null,
      productName: String(i.product_name),
      imageUrl: String(i.image_url || ''),
      dimensions: String(i.dimensions || ''),
      unitPriceInr: Number(i.unit_price_inr || 0),
      quantity: Number(i.quantity || 1),
      selectedOptions: String(i.selected_options || ''),
    })),
    delivery: formatSupabaseDelivery(deliveryRow),
  };
}

export async function ensureSupabaseCustomer(
  client: SupabaseClient,
  params: {
    authUserId: string;
    email: string;
    fullName: string;
    phone?: string;
    address?: string;
    city?: string;
    pincode?: string;
  }
): Promise<number | null> {
  const { data: existing } = await client
    .from('customers')
    .select('id, full_name, phone, address, city, pincode')
    .eq('auth_user_id', params.authUserId)
    .maybeSingle();

  if (existing) {
    return Number(existing.id);
  }

  const cleanEmail = params.email.trim().toLowerCase();
  const { data: byEmail } = await client
    .from('customers')
    .select('id')
    .eq('email', cleanEmail)
    .maybeSingle();

  if (byEmail) {
    await client
      .from('customers')
      .update({
        auth_user_id: params.authUserId,
        full_name: params.fullName,
        phone: params.phone || '',
        address: params.address || '',
      })
      .eq('id', byEmail.id);
    return Number(byEmail.id);
  }

  const { data: inserted, error } = await client
    .from('customers')
    .insert({
      auth_user_id: params.authUserId,
      email: cleanEmail,
      full_name: params.fullName,
      phone: params.phone || '',
      address: params.address || '',
      city: params.city || 'Sundargarh',
      pincode: params.pincode || '',
    })
    .select('id')
    .single();

  if (error || !inserted) return null;
  return Number(inserted.id);
}
