export type CollectionGroup = 'STEEL' | 'IRON' | 'ADDITIONAL';

export const WORKFLOW_STATUSES = [
  'Pending',
  'Confirmed',
  'In Progress',
  'Completed',
  'Dispatched',
  'Delivered',
  'Cancelled',
] as const;

export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];

export interface SupabaseHealthStatus {
  configured: boolean;
  projectId: string;
  tablesReady: boolean;
  hasSecretKey: boolean;
  message: string;
}

export interface SiteSettings {
  businessName: string;
  address: string;
  phone1: string;
  phone2: string;
  openingHours: string;
  instagramUrl: string;
  facebookUrl: string;
  additionalServicesSummary: string;
  razorpayConfigured: boolean;
  cloudinaryConfigured: boolean;
  supabaseConfigured?: boolean;
  supabaseTablesReady?: boolean;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  collectionGroup: CollectionGroup;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  categorySlug: string;
  collectionGroup: CollectionGroup;
  productType: string;
  material: string;
  designStyle: string;
  description: string;
  pricingType: 'FIXED' | 'QUOTE';
  priceInr: number | null;
  customizationOptions: string[];
  imageUrl: string;
  galleryUrls: string[];
  isFeatured: boolean;
  isRealPhoto: boolean;
  inStock: boolean;
  createdAt: string;
}

export interface ProjectItem {
  id: number;
  title: string;
  location: string;
  category: string;
  material: string;
  description: string;
  imageUrl: string;
  isRealPhoto: boolean;
  createdAt?: string;
}

export interface UserProfile {
  id: number | string;
  authUserId?: string;
  customerId?: number;
  name: string;
  email: string;
  phone: string;
  address: string;
  city?: string;
  pincode?: string;
  role: 'CUSTOMER' | 'ADMIN';
  authProvider?: 'supabase' | 'local';
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedOptions: string;
}

export interface DeliveryDetailRecord {
  id?: number;
  orderId?: number | null;
  bookingId?: number | null;
  recipientName: string;
  recipientPhone: string;
  addressLine: string;
  city: string;
  pincode: string;
  expectedDeliveryDate: string;
  actualDeliveryDate: string;
  deliveryStatus: WorkflowStatus;
  trackingNumber: string;
  carrierOrDriver: string;
  deliveryNotes: string;
  updatedAt?: string;
}

export interface BookingRecord {
  id: number;
  bookingCode: string;
  customerId: number | null;
  productId: number | null;
  productName: string;
  dimensions: string;
  material: string;
  quantity: number;
  estimatedPriceInr: number | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryAddress: string;
  city: string;
  pincode: string;
  bookingStatus: WorkflowStatus;
  preferredDate: string;
  notes: string;
  createdAt: string;
  updatedAt?: string;
  delivery?: DeliveryDetailRecord | null;
}

export interface OrderItem {
  id?: number;
  productId: number | null;
  productName: string;
  imageUrl: string;
  dimensions?: string;
  unitPriceInr: number;
  quantity: number;
  selectedOptions: string;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  customerId?: number | null;
  bookingId?: number | null;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  deliveryAddress: string;
  city: string;
  pincode: string;
  paymentMethod: 'COD' | 'RAZORPAY';
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  orderStatus: WorkflowStatus;
  subtotalInr: number;
  deliveryInr: number;
  totalInr: number;
  createdAt: string;
  updatedAt?: string;
  items: OrderItem[];
  delivery?: DeliveryDetailRecord | null;
}

export interface PaymentRecord {
  id: number;
  orderId: number | null;
  bookingId: number | null;
  paymentMethod: string;
  paymentStatus: string;
  amountInr: number;
  currency: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  paidAt: string;
  createdAt: string;
}

export interface EnquiryRecord {
  id: number;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  productId: number | null;
  productName: string;
  requiredProduct: string;
  dimensions: string;
  materialPreference: string;
  quantity: number;
  referenceImageUrl: string;
  notes: string;
  enquiryType: 'QUOTE' | 'CONTACT';
  status: 'NEW' | 'CONTACTED' | 'QUOTED' | 'CLOSED';
  createdAt: string;
}

export const GALLERY_CATEGORIES = [
  'Steel Gates',
  'Iron Gates',
  'Steel Grills',
  'Iron Grills',
  'Steel Swings / Jhula',
  'Railings',
  'Steel Furniture',
  'Other Fabrication Work',
] as const;

export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export interface GalleryImageItem {
  id: number;
  title: string;
  description: string;
  category: string;
  mediaUrl: string;
  storageProvider: string;
  published: boolean;
  createdAt: string;
}

export const VIDEO_CATEGORIES = [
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
] as const;

export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];

export interface WorkshopVideoItem {
  id: number;
  title: string;
  description: string;
  category: string;
  mediaUrl: string;
  thumbnailUrl: string;
  storageProvider: string;
  published: boolean;
  createdAt: string;
}
