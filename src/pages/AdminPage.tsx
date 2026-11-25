import React, { useCallback, useEffect, useState } from 'react';
import {
  Shield,
  Plus,
  Trash2,
  Upload,
  LogOut,
  Edit3,
  Check,
  X,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Database,
  RefreshCw,
  Truck,
  CalendarCheck,
  Copy,
  MailCheck,
  UserPlus,
  LogIn,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { isFrontendSupabaseConfigured, supabase } from '../lib/supabase.ts';
import {
  GALLERY_CATEGORIES,
  VIDEO_CATEGORIES,
  WORKFLOW_STATUSES,
  type BookingRecord,
  type Category,
  type CollectionGroup,
  type EnquiryRecord,
  type GalleryImageItem,
  type OrderRecord,
  type Product,
  type ProjectItem,
  type WorkshopVideoItem,
} from '../types.ts';

interface AdminCustomer {
  id: number;
  name: string;
  email: string;
  phone: string;
  address: string;
  city?: string;
  pincode?: string;
  createdAt: string;
}

export function AdminPage() {
  const {
    user,
    token,
    setSession,
    syncSupabaseSession,
    logout,
    refreshCatalog,
    supabaseStatus,
    refreshSupabaseStatus,
    notify,
  } = useApp();

  const [authStatus, setAuthStatus] = useState<{
    configuredViaEnv: boolean;
    needsFirstRunClaim: boolean;
  } | null>(null);
  const [adminLoginMode, setAdminLoginMode] = useState<'passcode' | 'supabase'>(
    isFrontendSupabaseConfigured ? 'supabase' : 'passcode'
  );
  const [supabaseAuthAction, setSupabaseAuthAction] = useState<'login' | 'register'>('login');
  const [adminFullName, setAdminFullName] = useState('RAZA FABRICATION Owner');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [registeredAdminInfo, setRegisteredAdminInfo] = useState<{
    uuid: string;
    email: string;
    fullName: string;
    emailConfirmed: boolean;
  } | null>(null);
  const [needsEmailResend, setNeedsEmailResend] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<
    | 'products'
    | 'gallery'
    | 'videos'
    | 'categories'
    | 'projects'
    | 'enquiries'
    | 'bookings'
    | 'orders'
    | 'customers'
    | 'settings'
  >('bookings');

  const [dataSource, setDataSource] = useState<'supabase' | 'local'>('local');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [galleryImages, setGalleryImages] = useState<GalleryImageItem[]>([]);
  const [workshopVideos, setWorkshopVideos] = useState<WorkshopVideoItem[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);

  // Delivery / Booking / Order Inline Editor State
  const [editingBookingId, setEditingBookingId] = useState<number | null>(null);
  const [bkEstPrice, setBkEstPrice] = useState('');
  const [bkDelivStatus, setBkDelivStatus] = useState('Pending');
  const [bkExpDate, setBkExpDate] = useState('');
  const [bkActualDate, setBkActualDate] = useState('');
  const [bkTrackNo, setBkTrackNo] = useState('');
  const [bkCarrier, setBkCarrier] = useState('');
  const [bkDelivNotes, setBkDelivNotes] = useState('');

  const [editingOrderId, setEditingOrderId] = useState<number | null>(null);
  const [ordPaymentStatus, setOrdPaymentStatus] = useState('PENDING');
  const [ordDelivStatus, setOrdDelivStatus] = useState('Pending');
  const [ordExpDate, setOrdExpDate] = useState('');
  const [ordActualDate, setOrdActualDate] = useState('');
  const [ordTrackNo, setOrdTrackNo] = useState('');
  const [ordCarrier, setOrdCarrier] = useState('');
  const [ordDelivNotes, setOrdDelivNotes] = useState('');

  // Gallery Management State
  const [gEditingId, setGEditingId] = useState<number | null>(null);
  const [gTitle, setGTitle] = useState('');
  const [gDesc, setGDesc] = useState('');
  const [gCategory, setGCategory] = useState<string>(GALLERY_CATEGORIES[0]);
  const [gPublished, setGPublished] = useState(true);
  const [gEditUrl, setGEditUrl] = useState('');
  const [gStagedFiles, setGStagedFiles] = useState<
    { file: File; previewUrl: string; title: string; category: string }[]
  >([]);
  const [gUploading, setGUploading] = useState(false);

  // Video Management State
  const [vEditingId, setVEditingId] = useState<number | null>(null);
  const [vTitle, setVTitle] = useState('');
  const [vDesc, setVDesc] = useState('');
  const [vCategory, setVCategory] = useState<string>(VIDEO_CATEGORIES[0]);
  const [vPublished, setVPublished] = useState(true);
  const [vMediaUrl, setVMediaUrl] = useState('');
  const [vThumbnailUrl, setVThumbnailUrl] = useState('');
  const [vStagedVideos, setVStagedVideos] = useState<
    { file: File; previewUrl: string; title: string; category: string }[]
  >([]);
  const [vUploading, setVUploading] = useState(false);

  // Product Form State
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState('steel-swings');
  const [pGroup, setPGroup] = useState<CollectionGroup>('STEEL');
  const [pType, setPType] = useState('Swing');
  const [pMaterial, setPMaterial] = useState('Stainless Steel 304');
  const [pDesign, setPDesign] = useState('Custom Scrollwork');
  const [pDesc, setPDesc] = useState('');
  const [pPricingType, setPPricingType] = useState<'QUOTE' | 'FIXED'>('QUOTE');
  const [pPrice, setPPrice] = useState('');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pOptions, setPOptions] = useState('');
  const [pFeatured, setPFeatured] = useState(true);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Category Form State
  const [cName, setCName] = useState('');
  const [cGroup, setCGroup] = useState<CollectionGroup>('ADDITIONAL');
  const [cDesc, setCDesc] = useState('');
  const [cImg, setCImg] = useState('/assets/aistudio/IMG_0835.JPG_f7b84c3a.jpeg');

  // Project Form State
  const [prTitle, setPrTitle] = useState('');
  const [prLocation, setPrLocation] = useState('Sundargarh, Odisha');
  const [prCategory, setPrCategory] = useState('Steel Swings');
  const [prMaterial, setPrMaterial] = useState('Heavy Steel');
  const [prDesc, setPrDesc] = useState('');
  const [prImageUrl, setPrImageUrl] = useState('');

  // Settings Form State
  const [sBusinessName, setSBusinessName] = useState('RAZA FABRICATION');
  const [sAddress, setSAddress] = useState('');
  const [sPhone1, setSPhone1] = useState('');
  const [sPhone2, setSPhone2] = useState('');
  const [sHours, setSHours] = useState('');
  const [sInstagram, setSInstagram] = useState('');
  const [sFacebook, setSFacebook] = useState('');
  const [sAddSummary, setSAddSummary] = useState('');

  useEffect(() => {
    fetch('/api/auth/admin/status')
      .then((r) => r.json())
      .then((d) => setAuthStatus(d))
      .catch(() => {});
  }, []);

  const loadOverview = useCallback(async () => {
    if (!token || user?.role !== 'ADMIN') return;
    const res = await fetch('/api/admin/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    setDataSource(data.dataSource === 'supabase' ? 'supabase' : 'local');
    setProducts(data.products || []);
    setCategories(data.categories || []);
    setProjects(data.projects || []);
    setGalleryImages(data.galleryImages || []);
    setWorkshopVideos(data.workshopVideos || []);
    setEnquiries(data.enquiries || []);
    setBookings(data.bookings || []);
    setOrders(data.orders || []);
    setCustomers(data.customers || []);
    if (data.settings) {
      setSBusinessName(data.settings.businessName || 'RAZA FABRICATION');
      setSAddress(data.settings.address || '');
      setSPhone1(data.settings.phone1 || '');
      setSPhone2(data.settings.phone2 || '');
      setSHours(data.settings.openingHours || '');
      setSInstagram(data.settings.instagramUrl || '');
      setSFacebook(data.settings.facebookUrl || '');
      setSAddSummary(data.settings.additionalServicesSummary || '');
    }
  }, [token, user]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleAdminAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    setNeedsEmailResend(false);
    setAuthSubmitting(true);
    try {
      if (adminLoginMode === 'supabase' && isFrontendSupabaseConfigured && supabase) {
        const cleanEmail = adminEmail.trim().toLowerCase();

        if (supabaseAuthAction === 'register') {
          if (adminPassword.length < 8) {
            throw new Error('Admin password must be at least 8 characters long.');
          }
          if (adminPassword !== adminConfirmPassword) {
            throw new Error('Passwords do not match.');
          }

          const { data, error: signUpErr } = await supabase.auth.signUp({
            email: cleanEmail,
            password: adminPassword,
            options: {
              data: {
                full_name: adminFullName.trim() || 'RAZA FABRICATION Owner',
              },
            },
          });

          if (signUpErr) throw new Error(signUpErr.message);
          if (!data.user?.id) {
            throw new Error('Registration did not return a Supabase Auth user UUID.');
          }

          // Check if already authorized (e.g., email confirmed + server ADMIN_EMAIL/pre-seeded row)
          if (data.session?.access_token) {
            const synced = await syncSupabaseSession(data.session.access_token);
            if (synced?.role === 'ADMIN') {
              setAdminPassword('');
              setAdminConfirmPassword('');
              notify('Admin account registered and verified.', 'success');
              return;
            }
            // Prevent non-admin Supabase session from lingering on /admin
            await supabase.auth.signOut();
          }

          setRegisteredAdminInfo({
            uuid: data.user.id,
            email: data.user.email || cleanEmail,
            fullName: adminFullName.trim() || 'RAZA FABRICATION Owner',
            emailConfirmed: Boolean(data.session),
          });
          setAdminPassword('');
          setAdminConfirmPassword('');
          notify('Supabase account registered. Copy your Auth UUID below to authorize admin access.', 'success');
          return;
        }

        const { data, error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: adminPassword,
        });
        if (signInErr) {
          if (signInErr.message.toLowerCase().includes('email not confirmed')) {
            setNeedsEmailResend(true);
          }
          throw new Error(signInErr.message);
        }
        if (!data.session?.access_token || !data.user?.id) {
          throw new Error('Could not obtain Supabase session.');
        }
        const synced = await syncSupabaseSession(data.session.access_token);
        if (!synced || synced.role !== 'ADMIN') {
          const pendingUuid = data.user.id;
          const pendingEmail = data.user.email || cleanEmail;
          await logout();
          setRegisteredAdminInfo({
            uuid: pendingUuid,
            email: pendingEmail,
            fullName: synced?.name || 'RAZA FABRICATION Owner',
            emailConfirmed: true,
          });
          throw new Error(
            'Your Supabase account is authenticated, but not yet listed as an active admin in public.admin_users.'
          );
        }
        setRegisteredAdminInfo(null);
        setAdminPassword('');
        notify('Admin session unlocked via Supabase Auth.', 'success');
        return;
      }

      const endpoint = authStatus?.needsFirstRunClaim
        ? '/api/auth/admin/claim'
        : '/api/auth/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: adminPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Authentication failed');
      setSession(data.token, data.user);
      setAdminPassword('');
      notify('Admin session unlocked.', 'success');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleResendAdminVerification() {
    if (!supabase || !adminEmail.trim()) return;
    setResendingEmail(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: adminEmail.trim().toLowerCase(),
      });
      if (error) throw new Error(error.message);
      notify('Verification email re-sent. Check your inbox.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to resend verification email.', 'error');
    } finally {
      setResendingEmail(false);
    }
  }

  function copyTextToClipboard(text: string, label: string) {
    navigator.clipboard
      ?.writeText(text)
      .then(() => notify(`${label} copied to clipboard.`, 'success'))
      .catch(() => notify('Copy failed — select and copy manually.', 'error'));
  }

  async function handleFileUpload(
    file: File,
    onSuccess: (url: string) => void
  ) {
    if (!token) return;
    setUploadingImage(true);
    try {
      const form = new FormData();
      form.append('image', file);
      const res = await fetch('/api/admin/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      onSuccess(data.imageUrl);
      notify(`Image uploaded (${data.storage}).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Upload failed', 'error');
    } finally {
      setUploadingImage(false);
    }
  }

  function startEditProduct(prod: Product) {
    setEditingProductId(prod.id);
    setPName(prod.name);
    setPCat(prod.categorySlug);
    setPGroup(prod.collectionGroup);
    setPType(prod.productType);
    setPMaterial(prod.material);
    setPDesign(prod.designStyle);
    setPDesc(prod.description);
    setPPricingType(prod.pricingType);
    setPPrice(prod.priceInr ? String(prod.priceInr) : '');
    setPImageUrl(prod.imageUrl);
    setPOptions(prod.customizationOptions.join(', '));
    setPFeatured(prod.isFeatured);
  }

  function resetProductForm() {
    setEditingProductId(null);
    setPName('');
    setPDesc('');
    setPPrice('');
    setPImageUrl('');
    setPOptions('');
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;

    const payload = {
      name: pName,
      categorySlug: pCat,
      collectionGroup: pGroup,
      productType: pType,
      material: pMaterial,
      designStyle: pDesign,
      description: pDesc,
      pricingType: pPricingType,
      priceInr: pPricingType === 'FIXED' ? Number(pPrice) : null,
      imageUrl: pImageUrl,
      customizationOptions: pOptions
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isFeatured: pFeatured,
      isRealPhoto: pImageUrl.startsWith('/uploads/') || pImageUrl.startsWith('/assets/'),
    };

    const url = editingProductId
      ? `/api/admin/products/${editingProductId}`
      : '/api/admin/products';
    const method = editingProductId ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not save product', 'error');
      return;
    }
    notify(editingProductId ? 'Product updated.' : 'Product added.', 'success');
    resetProductForm();
    await loadOverview();
    await refreshCatalog();
  }

  async function handleDeleteProduct(id: number) {
    if (!token) return;
    await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    notify('Product removed.', 'info');
    await loadOverview();
    await refreshCatalog();
  }

  async function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: cName,
        collectionGroup: cGroup,
        description: cDesc,
        imageUrl: cImg,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not create category', 'error');
      return;
    }
    setCName('');
    setCDesc('');
    notify('Category added.', 'success');
    await loadOverview();
    await refreshCatalog();
  }

  async function handleAddProject(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/projects', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: prTitle,
        location: prLocation,
        category: prCategory,
        material: prMaterial,
        description: prDesc,
        imageUrl: prImageUrl,
        isRealPhoto: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Could not add project', 'error');
      return;
    }
    setPrTitle('');
    setPrDesc('');
    setPrImageUrl('');
    notify('Project published.', 'success');
    await loadOverview();
    await refreshCatalog();
  }

  async function handleEnquiryStatus(id: number, status: string) {
    if (!token) return;
    await fetch(`/api/admin/enquiries/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    notify('Enquiry status updated.', 'success');
    await loadOverview();
  }

  async function handleOrderStatus(id: number, orderStatus: string) {
    if (!token) return;
    const res = await fetch(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ orderStatus }),
    });
    if (res.ok) {
      notify('Order status updated.', 'success');
      await loadOverview();
    } else {
      notify('Could not update order status.', 'error');
    }
  }

  async function handleBookingStatus(id: number, bookingStatus: string) {
    if (!token) return;
    const res = await fetch(`/api/admin/bookings/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ bookingStatus }),
    });
    if (res.ok) {
      notify('Booking status updated.', 'success');
      await loadOverview();
    } else {
      notify('Could not update booking status.', 'error');
    }
  }

  function openBookingEditor(bk: BookingRecord) {
    setEditingBookingId(bk.id);
    setBkEstPrice(bk.estimatedPriceInr ? String(bk.estimatedPriceInr) : '');
    setBkDelivStatus(bk.delivery?.deliveryStatus || bk.bookingStatus || 'Pending');
    setBkExpDate(bk.delivery?.expectedDeliveryDate || bk.preferredDate || '');
    setBkActualDate(bk.delivery?.actualDeliveryDate || '');
    setBkTrackNo(bk.delivery?.trackingNumber || '');
    setBkCarrier(bk.delivery?.carrierOrDriver || '');
    setBkDelivNotes(bk.delivery?.deliveryNotes || '');
  }

  async function handleSaveBookingDetails(e: React.FormEvent, id: number) {
    e.preventDefault();
    if (!token) return;
    const res = await fetch(`/api/admin/bookings/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        estimatedPriceInr: bkEstPrice ? Number(bkEstPrice) : null,
        deliveryStatus: bkDelivStatus,
        expectedDeliveryDate: bkExpDate,
        actualDeliveryDate: bkActualDate,
        trackingNumber: bkTrackNo,
        carrierOrDriver: bkCarrier,
        deliveryNotes: bkDelivNotes,
      }),
    });
    if (res.ok) {
      notify('Booking & delivery tracking saved.', 'success');
      setEditingBookingId(null);
      await loadOverview();
    } else {
      notify('Failed to update booking details.', 'error');
    }
  }

  function openOrderEditor(ord: OrderRecord) {
    setEditingOrderId(ord.id);
    setOrdPaymentStatus(ord.paymentStatus);
    setOrdDelivStatus(ord.delivery?.deliveryStatus || ord.orderStatus || 'Pending');
    setOrdExpDate(ord.delivery?.expectedDeliveryDate || '');
    setOrdActualDate(ord.delivery?.actualDeliveryDate || '');
    setOrdTrackNo(ord.delivery?.trackingNumber || '');
    setOrdCarrier(ord.delivery?.carrierOrDriver || '');
    setOrdDelivNotes(ord.delivery?.deliveryNotes || '');
  }

  async function handleSaveOrderDetails(e: React.FormEvent, id: number) {
    e.preventDefault();
    if (!token) return;
    const res = await fetch(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        paymentStatus: ordPaymentStatus,
        deliveryStatus: ordDelivStatus,
        expectedDeliveryDate: ordExpDate,
        actualDeliveryDate: ordActualDate,
        trackingNumber: ordTrackNo,
        carrierOrDriver: ordCarrier,
        deliveryNotes: ordDelivNotes,
      }),
    });
    if (res.ok) {
      notify('Order payment & delivery tracking saved.', 'success');
      setEditingOrderId(null);
      await loadOverview();
    } else {
      notify('Failed to update order delivery details.', 'error');
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        businessName: sBusinessName,
        address: sAddress,
        phone1: sPhone1,
        phone2: sPhone2,
        openingHours: sHours,
        instagramUrl: sInstagram,
        facebookUrl: sFacebook,
        additionalServicesSummary: sAddSummary,
      }),
    });
    if (res.ok) {
      notify('Website settings updated.', 'success');
      await refreshCatalog();
    }
  }

  // ---------- GALLERY MANAGEMENT HANDLERS ----------

  function handleSelectGalleryFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const next = Array.from(files).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
      category: gCategory,
    }));
    setGStagedFiles((prev) => [...prev, ...next].slice(0, 20));
  }

  function removeStagedGalleryFile(idx: number) {
    setGStagedFiles((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  }

  function resetGalleryForm() {
    gStagedFiles.forEach((f) => URL.revokeObjectURL(f.previewUrl));
    setGEditingId(null);
    setGTitle('');
    setGDesc('');
    setGCategory(GALLERY_CATEGORIES[0]);
    setGPublished(true);
    setGEditUrl('');
    setGStagedFiles([]);
  }

  async function handleSaveGallery(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;

    if (gEditingId) {
      const res = await fetch(`/api/admin/gallery/${gEditingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: gTitle,
          description: gDesc,
          category: gCategory,
          mediaUrl: gEditUrl,
          published: gPublished,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not update gallery image.', 'error');
        return;
      }
      notify('Gallery image updated.', 'success');
      resetGalleryForm();
      await loadOverview();
      await refreshCatalog();
      return;
    }

    if (gStagedFiles.length === 0) {
      notify('Select one or more fabrication photos to upload.', 'error');
      return;
    }

    setGUploading(true);
    try {
      const form = new FormData();
      gStagedFiles.forEach((entry) => form.append('images', entry.file));
      const uploadRes = await fetch('/api/admin/gallery/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData.error || 'Image upload failed');
      }

      const uploadedFiles = uploadData.files as {
        mediaUrl: string;
        storageProvider: string;
      }[];

      const itemsPayload = uploadedFiles.map((f, index) => ({
        title:
          gStagedFiles.length === 1 && gTitle.trim()
            ? gTitle.trim()
            : gStagedFiles[index]?.title.trim() || gTitle.trim() || `${gCategory} Photo`,
        description: gDesc.trim(),
        category: gStagedFiles[index]?.category || gCategory,
        mediaUrl: f.mediaUrl,
        storageProvider: f.storageProvider,
        published: gPublished,
      }));

      const saveRes = await fetch('/api/admin/gallery', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ items: itemsPayload }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(saveData.error || 'Failed to save gallery metadata');
      }

      notify(
        `${itemsPayload.length} gallery image${itemsPayload.length > 1 ? 's' : ''} saved.`,
        'success'
      );
      resetGalleryForm();
      await loadOverview();
      await refreshCatalog();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Gallery upload failed', 'error');
    } finally {
      setGUploading(false);
    }
  }

  async function handleToggleGalleryPublish(item: GalleryImageItem) {
    if (!token) return;
    const res = await fetch(`/api/admin/gallery/${item.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ published: !item.published }),
    });
    if (res.ok) {
      notify(item.published ? 'Image unpublished.' : 'Image published to Gallery.', 'info');
      await loadOverview();
      await refreshCatalog();
    }
  }

  async function handleDeleteGallery(id: number) {
    if (!token) return;
    await fetch(`/api/admin/gallery/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    notify('Gallery image deleted.', 'info');
    await loadOverview();
    await refreshCatalog();
  }

  // ---------- VIDEO MANAGEMENT HANDLERS ----------

  function handleSelectVideoFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const next = Array.from(files).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      title: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '),
      category: vCategory,
    }));
    setVStagedVideos((prev) => [...prev, ...next].slice(0, 10));
  }

  function removeStagedVideo(idx: number) {
    setVStagedVideos((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  }

  function resetVideoForm() {
    vStagedVideos.forEach((v) => URL.revokeObjectURL(v.previewUrl));
    setVEditingId(null);
    setVTitle('');
    setVDesc('');
    setVCategory(VIDEO_CATEGORIES[0]);
    setVPublished(true);
    setVMediaUrl('');
    setVThumbnailUrl('');
    setVStagedVideos([]);
  }

  async function handleSaveVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;

    if (vEditingId) {
      const res = await fetch(`/api/admin/videos/${vEditingId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: vTitle,
          description: vDesc,
          category: vCategory,
          mediaUrl: vMediaUrl,
          thumbnailUrl: vThumbnailUrl,
          published: vPublished,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not update video.', 'error');
        return;
      }
      notify('Workshop video updated.', 'success');
      resetVideoForm();
      await loadOverview();
      await refreshCatalog();
      return;
    }

    if (vStagedVideos.length === 0) {
      notify('Select one or more workshop video files (MP4, WebM, or MOV) to upload.', 'error');
      return;
    }

    setVUploading(true);
    try {
      const form = new FormData();
      vStagedVideos.forEach((entry) => form.append('videos', entry.file));
      const uploadRes = await fetch('/api/admin/videos/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        throw new Error(uploadData.error || 'Video upload failed');
      }

      const uploadedFiles = uploadData.files as {
        mediaUrl: string;
        storageProvider: string;
      }[];

      const itemsPayload = uploadedFiles.map((f, index) => ({
        title:
          vStagedVideos.length === 1 && vTitle.trim()
            ? vTitle.trim()
            : vStagedVideos[index]?.title.trim() || vTitle.trim() || `${vCategory} Video`,
        description: vDesc.trim(),
        category: vStagedVideos[index]?.category || vCategory,
        mediaUrl: f.mediaUrl,
        thumbnailUrl: vThumbnailUrl.trim(),
        storageProvider: f.storageProvider || 'local',
        published: vPublished,
      }));

      const saveRes = await fetch('/api/admin/videos', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ items: itemsPayload }),
      });
      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(saveData.error || 'Failed to save video details');
      }

      notify(
        `${itemsPayload.length} workshop video${itemsPayload.length > 1 ? 's' : ''} saved.`,
        'success'
      );
      resetVideoForm();
      await loadOverview();
      await refreshCatalog();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Video upload failed', 'error');
    } finally {
      setVUploading(false);
    }
  }

  async function handleToggleVideoPublish(video: WorkshopVideoItem) {
    if (!token) return;
    const res = await fetch(`/api/admin/videos/${video.id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ published: !video.published }),
    });
    if (res.ok) {
      notify(video.published ? 'Video unpublished.' : 'Video published to Videos page.', 'info');
      await loadOverview();
      await refreshCatalog();
    }
  }

  async function handleDeleteVideo(id: number) {
    if (!token) return;
    await fetch(`/api/admin/videos/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    notify('Workshop video deleted.', 'info');
    await loadOverview();
    await refreshCatalog();
  }

  if (!user || user.role !== 'ADMIN') {
    const authSqlSnippet = registeredAdminInfo
      ? `INSERT INTO public.admin_users (auth_user_id, email, full_name, role, is_active)\nVALUES ('${registeredAdminInfo.uuid}', '${registeredAdminInfo.email}', '${registeredAdminInfo.fullName.replace(/'/g, "''")}', 'ADMIN', TRUE)\nON CONFLICT (email) DO UPDATE SET auth_user_id = EXCLUDED.auth_user_id, is_active = TRUE;`
      : '';

    return (
      <div className="max-w-lg mx-auto px-4 py-14 sm:py-18 space-y-5">
        {user && user.role !== 'ADMIN' && (
          <div className="p-4 rounded-xl bg-red-950/40 border border-red-500/40 flex flex-wrap items-center justify-between gap-3 text-xs text-red-100">
            <span>
              Signed in as customer (<strong className="font-mono">{user.email}</strong>).
              Only authorized admins can open the workshop console.
            </span>
            <button
              type="button"
              onClick={logout}
              className="px-3 py-1.5 rounded-lg bg-[#0B0C0E] border border-red-400/40 text-red-200 hover:text-white cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        )}

        <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-[#D4AF37] shrink-0" />
            <div>
              <h1 className="font-display text-xl font-bold text-[#F4F5F7]">
                Owner Admin Portal
              </h1>
              <p className="text-xs text-[#868F9B]">
                Protected by Supabase Authentication &amp; Row Level Security.
              </p>
            </div>
          </div>

          {isFrontendSupabaseConfigured && adminLoginMode === 'supabase' && (
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0B0C0E] border border-[#262A32]">
              <button
                type="button"
                onClick={() => {
                  setSupabaseAuthAction('login');
                  setAuthError('');
                }}
                className={`py-2 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  supabaseAuthAction === 'login'
                    ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                    : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
                }`}
              >
                Admin Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setSupabaseAuthAction('register');
                  setAuthError('');
                  setNeedsEmailResend(false);
                }}
                className={`py-2 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  supabaseAuthAction === 'register'
                    ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                    : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
                }`}
              >
                Register Admin
              </button>
            </div>
          )}

          {registeredAdminInfo && (
            <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#D4AF37]/50 space-y-3 text-xs">
              <div className="flex items-start gap-2.5">
                <MailCheck className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-[#F4F5F7]">
                    Supabase Auth Account Ready
                  </p>
                  <p className="text-[#B8BFC9]">
                    {registeredAdminInfo.emailConfirmed
                      ? 'Your email is verified. Authorize your UUID in public.admin_users to unlock /admin.'
                      : 'Check your email inbox and click the Supabase confirmation link, then authorize your UUID in public.admin_users.'}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-[#121418] border border-[#262A32] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] uppercase tracking-wider text-[#868F9B]">
                    Your Supabase Auth UUID
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyTextToClipboard(registeredAdminInfo.uuid, 'Supabase Auth UUID')
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy UUID
                  </button>
                </div>
                <p className="font-mono text-xs text-[#F4F5F7] break-all select-all">
                  {registeredAdminInfo.uuid}
                </p>
                <p className="text-[11px] text-[#868F9B]">
                  Email: <span className="text-[#B8BFC9]">{registeredAdminInfo.email}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#868F9B]">
                    Run in Supabase SQL Editor to authorize admin access:
                  </span>
                  <button
                    type="button"
                    onClick={() => copyTextToClipboard(authSqlSnippet, 'Admin SQL')}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D4AF37] hover:underline cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    Copy SQL
                  </button>
                </div>
                <pre className="p-2.5 rounded-lg bg-[#121418] border border-[#262A32] text-[10px] font-mono text-[#B8BFC9] overflow-x-auto whitespace-pre-wrap break-all">
                  {authSqlSnippet}
                </pre>
              </div>

              {supabaseAuthAction === 'register' && (
                <button
                  type="button"
                  onClick={() => {
                    setSupabaseAuthAction('login');
                    setAuthError('');
                  }}
                  className="w-full py-2 rounded-lg border border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/10 cursor-pointer"
                >
                  Already Authorized? Switch to Admin Sign In
                </button>
              )}
            </div>
          )}

          {authError && (
            <div className="p-3 rounded-lg bg-red-950/50 border border-red-500/40 text-xs text-red-200 space-y-2">
              <p>{authError}</p>
              {needsEmailResend && (
                <button
                  type="button"
                  disabled={resendingEmail}
                  onClick={handleResendAdminVerification}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#D4AF37] hover:underline cursor-pointer"
                >
                  <MailCheck className="w-3.5 h-3.5" />
                  {resendingEmail ? 'Sending...' : 'Resend Confirmation Email'}
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleAdminAuth} className="space-y-4">
            {adminLoginMode === 'supabase' && supabaseAuthAction === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
                  Owner / Admin Name *
                </label>
                <input
                  type="text"
                  required
                  value={adminFullName}
                  onChange={(e) => setAdminFullName(e.target.value)}
                  placeholder="RAZA FABRICATION Owner"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            )}

            {adminLoginMode === 'supabase' && (
              <div>
                <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
                  Admin Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="owner@razafabrication.com"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
                {adminLoginMode === 'supabase'
                  ? supabaseAuthAction === 'register'
                    ? 'Create Admin Password (min 8 chars) *'
                    : 'Password *'
                  : 'Admin Passcode *'}
              </label>
              <input
                type="password"
                required
                minLength={
                  adminLoginMode === 'supabase' && supabaseAuthAction === 'register' ? 8 : 1
                }
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            {adminLoginMode === 'supabase' && supabaseAuthAction === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#B8BFC9] mb-1">
                  Confirm Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={adminConfirmPassword}
                  onChange={(e) => setAdminConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C558] disabled:opacity-50 cursor-pointer"
            >
              {adminLoginMode === 'supabase' ? (
                supabaseAuthAction === 'register' ? (
                  <UserPlus className="w-4 h-4" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )
              ) : null}
              {authSubmitting
                ? 'Please wait...'
                : adminLoginMode === 'supabase'
                ? supabaseAuthAction === 'register'
                  ? 'Register Admin with Supabase'
                  : 'Sign In to Admin Dashboard'
                : 'Unlock with Server Passcode'}
            </button>
          </form>

          {isFrontendSupabaseConfigured && authStatus?.configuredViaEnv && (
            <div className="pt-3 border-t border-[#262A32] text-center">
              <button
                type="button"
                onClick={() => {
                  setAdminLoginMode((m) => (m === 'supabase' ? 'passcode' : 'supabase'));
                  setAuthError('');
                }}
                className="text-xs text-[#868F9B] hover:text-[#D4AF37] cursor-pointer"
              >
                {adminLoginMode === 'supabase'
                  ? 'Use Server Env Passcode instead'
                  : 'Back to Supabase Admin Login'}
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#262A32]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            RAZA FABRICATION Owner Console
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F5F7]">
            Workshop Management Dashboard
          </h1>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Lock &amp; Sign Out
        </button>
      </div>

      {/* Supabase Cloud PostgreSQL Connection Diagnostics */}
      {supabaseStatus && (
        <div
          className={`rounded-xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            supabaseStatus.tablesReady
              ? 'bg-[#121418] border-[#D4AF37]/40'
              : 'bg-[#1A1610] border-[#D4AF37]/50'
          }`}
        >
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[#F4F5F7]">
                  Supabase Cloud PostgreSQL ({supabaseStatus.projectId})
                </span>
                <span className="font-mono text-[#D4AF37]">
                  · Active Store: {dataSource === 'supabase' ? 'Supabase Cloud' : 'Local Mirror'}
                </span>
                <span className="text-[#868F9B]">
                  · Secret Key: {supabaseStatus.hasSecretKey ? 'Configured' : 'Not Added'}
                </span>
              </div>
              <p className="text-[#B8BFC9]">{supabaseStatus.message}</p>
              {!supabaseStatus.tablesReady && (
                <p className="text-[#868F9B]">
                  Run <code className="text-[#F4F5F7]">/supabase/schema.sql</code> and{' '}
                  <code className="text-[#F4F5F7]">/supabase/seed.sql</code> in Supabase
                  SQL Editor, then click Re-check.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={async () => {
              await refreshSupabaseStatus();
              await loadOverview();
              notify('Supabase connection status refreshed.', 'info');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#262A32] bg-[#0B0C0E] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37] shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#D4AF37]" />
            Re-check Supabase
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-[#121418] border border-[#262A32]">
        {(
          [
            { id: 'bookings', label: `Bookings (${bookings.length})` },
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'enquiries', label: `Enquiries (${enquiries.length})` },
            { id: 'products', label: `Products (${products.length})` },
            { id: 'gallery', label: `Gallery (${galleryImages.length})` },
            { id: 'videos', label: `Videos (${workshopVideos.length})` },
            { id: 'categories', label: `Categories (${categories.length})` },
            { id: 'projects', label: `Projects (${projects.length})` },
            { id: 'customers', label: `Customers (${customers.length})` },
            { id: 'settings', label: 'Contact & Settings' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB: PRODUCTS */}
      {activeTab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-5 bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#F4F5F7]">
                {editingProductId ? 'Edit Product' : 'Add New Product'}
              </h2>
              {editingProductId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs text-[#868F9B] hover:text-[#F4F5F7] inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>

            <input
              type="text"
              required
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              placeholder="Product Name *"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={pGroup}
                onChange={(e) => setPGroup(e.target.value as CollectionGroup)}
                className="px-3 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              >
                <option value="STEEL">Steel Collection</option>
                <option value="IRON">Iron Collection</option>
                <option value="ADDITIONAL">Additional Work</option>
              </select>

              <select
                value={pCat}
                onChange={(e) => setPCat(e.target.value)}
                className="px-3 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={pType}
                onChange={(e) => setPType(e.target.value)}
                placeholder="Type (Swing, Gate, Grill...)"
                className="px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              />
              <input
                type="text"
                required
                value={pMaterial}
                onChange={(e) => setPMaterial(e.target.value)}
                placeholder="Material (304 Steel / Mild Steel)"
                className="px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              />
            </div>

            <input
              type="text"
              value={pDesign}
              onChange={(e) => setPDesign(e.target.value)}
              placeholder="Design Style"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
            />

            <div className="grid grid-cols-2 gap-3">
              <select
                value={pPricingType}
                onChange={(e) => setPPricingType(e.target.value as 'QUOTE' | 'FIXED')}
                className="px-3 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              >
                <option value="QUOTE">Custom Quote (No Fixed Price)</option>
                <option value="FIXED">Fixed Ready-Made Price (INR)</option>
              </select>

              {pPricingType === 'FIXED' && (
                <input
                  type="number"
                  min={1}
                  required
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  placeholder="Price in ₹"
                  className="px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] font-mono"
                />
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[#B8BFC9]">
                Product Photograph (Upload or Paste URL) *
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={pImageUrl}
                  onChange={(e) => setPImageUrl(e.target.value)}
                  placeholder="/uploads/... or https://..."
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4AF37]/50 bg-[#0B0C0E] text-xs font-medium text-[#D4AF37] cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingImage ? '...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file, setPImageUrl);
                    }}
                  />
                </label>
              </div>
            </div>

            <textarea
              required
              rows={3}
              value={pDesc}
              onChange={(e) => setPDesc(e.target.value)}
              placeholder="Product Description *"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
            />

            <input
              type="text"
              value={pOptions}
              onChange={(e) => setPOptions(e.target.value)}
              placeholder="Customization options (comma-separated)"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
            />

            <label className="flex items-center gap-2 text-xs text-[#B8BFC9] cursor-pointer">
              <input
                type="checkbox"
                checked={pFeatured}
                onChange={(e) => setPFeatured(e.target.checked)}
                className="accent-[#D4AF37]"
              />
              Show in Featured Designs
            </label>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] cursor-pointer"
            >
              {editingProductId ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {editingProductId ? 'Update Product' : 'Save Product'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {products.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#121418] border border-[#262A32] rounded-xl p-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <SafeImage
                    src={prod.imageUrl}
                    alt={prod.name}
                    className="w-16 h-14 rounded-lg object-cover shrink-0 bg-[#0B0C0E]"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4F5F7] truncate">
                      {prod.name}
                    </p>
                    <p className="text-xs text-[#868F9B] truncate">
                      {prod.collectionGroup} · {prod.material} ·{' '}
                      {prod.pricingType === 'FIXED' && prod.priceInr
                        ? `₹${prod.priceInr.toLocaleString('en-IN')}`
                        : 'Custom Quote'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditProduct(prod)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#262A32] text-xs text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(prod.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-900/50 text-xs text-red-400 hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: CATEGORIES */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleAddCategory}
            className="lg:col-span-5 bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-[#F4F5F7]">
              Add Fabrication Category
            </h2>
            <input
              type="text"
              required
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              placeholder="Category Name (e.g., Steel Chairs)"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
            />
            <select
              value={cGroup}
              onChange={(e) => setCGroup(e.target.value as CollectionGroup)}
              className="w-full px-3 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
            >
              <option value="STEEL">Steel Collection</option>
              <option value="IRON">Iron Collection</option>
              <option value="ADDITIONAL">Additional Fabrication Work</option>
            </select>
            <textarea
              required
              rows={3}
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
              placeholder="Category Description"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
            />
            <div className="flex gap-2">
              <input
                type="text"
                value={cImg}
                onChange={(e) => setCImg(e.target.value)}
                placeholder="Image URL"
                className="flex-1 px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#D4AF37]/50 text-xs text-[#D4AF37] cursor-pointer">
                Upload
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file, setCImg);
                  }}
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold cursor-pointer"
            >
              Add Category
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-4 bg-[#121418] border border-[#262A32] rounded-xl p-4"
              >
                <div>
                  <p className="text-sm font-semibold text-[#F4F5F7]">{cat.name}</p>
                  <p className="text-xs text-[#868F9B]">
                    {cat.collectionGroup} · {cat.slug}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/admin/categories/${cat.id}`, {
                      method: 'DELETE',
                      headers: { Authorization: `Bearer ${token}` },
                    });
                    await loadOverview();
                    await refreshCatalog();
                  }}
                  className="p-2 text-red-400 hover:bg-red-950/40 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: PROJECTS */}
      {activeTab === 'projects' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleAddProject}
            className="lg:col-span-5 bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-[#F4F5F7]">
              Add Completed Customer Project
            </h2>
            <input
              type="text"
              required
              value={prTitle}
              onChange={(e) => setPrTitle(e.target.value)}
              placeholder="Project Title"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                value={prLocation}
                onChange={(e) => setPrLocation(e.target.value)}
                placeholder="Location"
                className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              />
              <input
                type="text"
                value={prCategory}
                onChange={(e) => setPrCategory(e.target.value)}
                placeholder="Category"
                className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              />
            </div>
            <input
              type="text"
              value={prMaterial}
              onChange={(e) => setPrMaterial(e.target.value)}
              placeholder="Material Used"
              className="w-full px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={prImageUrl}
                onChange={(e) => setPrImageUrl(e.target.value)}
                placeholder="Project Photo URL *"
                className="flex-1 px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#D4AF37]/50 text-xs text-[#D4AF37] cursor-pointer">
                Upload
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileUpload(file, setPrImageUrl);
                  }}
                />
              </label>
            </div>
            <textarea
              required
              rows={3}
              value={prDesc}
              onChange={(e) => setPrDesc(e.target.value)}
              placeholder="Project Description *"
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold cursor-pointer"
            >
              Publish Project
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {projects.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-4 bg-[#121418] border border-[#262A32] rounded-xl p-4"
              >
                <SafeImage
                  src={p.imageUrl}
                  alt={p.title}
                  className="w-20 h-16 rounded-lg object-cover shrink-0"
                />
                <div>
                  <p className="text-sm font-semibold text-[#F4F5F7]">{p.title}</p>
                  <p className="text-xs text-[#868F9B]">
                    {p.category} · {p.location}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: ENQUIRIES */}
      {activeTab === 'enquiries' && (
        <div className="space-y-4">
          {enquiries.length === 0 ? (
            <div className="bg-[#121418] border border-[#262A32] rounded-xl p-8 text-sm text-[#868F9B]">
              No customer enquiries received yet.
            </div>
          ) : (
            enquiries.map((enq) => (
              <div
                key={enq.id}
                className="bg-[#121418] border border-[#262A32] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <p className="text-sm font-semibold text-[#F4F5F7]">
                    {enq.requiredProduct} — {enq.customerName} (
                    <span className="font-mono text-[#D4AF37]">{enq.customerPhone}</span>)
                  </p>
                  <p className="text-xs text-[#B8BFC9]">
                    Material: {enq.materialPreference || 'Not specified'} · Dimensions:{' '}
                    {enq.dimensions || 'Not specified'} · Qty: {enq.quantity}
                  </p>
                  {enq.notes && (
                    <p className="text-xs text-[#868F9B]">{enq.notes}</p>
                  )}
                  {enq.referenceImageUrl && (
                    <a
                      href={enq.referenceImageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-xs text-[#D4AF37] hover:underline"
                    >
                      View Uploaded Reference Photo →
                    </a>
                  )}
                </div>

                <select
                  value={enq.status}
                  onChange={(e) => handleEnquiryStatus(enq.id, e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] shrink-0"
                >
                  <option value="NEW">NEW</option>
                  <option value="CONTACTED">CONTACTED</option>
                  <option value="QUOTED">QUOTED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: BOOKINGS */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <div className="bg-[#121418] border border-[#262A32] rounded-xl p-8 text-sm text-[#868F9B]">
              No customer fabrication bookings received yet.
            </div>
          ) : (
            bookings.map((bk) => (
              <div
                key={bk.id}
                className="bg-[#121418] border border-[#262A32] rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CalendarCheck className="w-4 h-4 text-[#D4AF37]" />
                      <p className="text-sm font-mono font-semibold text-[#F4F5F7]">
                        {bk.bookingCode} · {bk.productName} (Qty {bk.quantity})
                      </p>
                      {bk.estimatedPriceInr ? (
                        <span className="text-xs font-mono text-[#D4AF37]">
                          · ₹{bk.estimatedPriceInr.toLocaleString('en-IN')}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-[#B8BFC9]">
                      {bk.customerName} (<span className="font-mono">{bk.customerPhone}</span>)
                      {' — '}
                      {bk.deliveryAddress}, {bk.city} {bk.pincode}
                    </p>
                    <p className="text-xs text-[#868F9B]">
                      Material: {bk.material || 'Standard'} · Dimensions:{' '}
                      {bk.dimensions || 'Not specified'}
                      {bk.preferredDate ? ` · Preferred Date: ${bk.preferredDate}` : ''}
                    </p>
                    {bk.notes && <p className="text-xs text-[#868F9B]">Notes: {bk.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={bk.bookingStatus}
                      onChange={(e) => handleBookingStatus(bk.id, e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
                    >
                      {WORKFLOW_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        editingBookingId === bk.id
                          ? setEditingBookingId(null)
                          : openBookingEditor(bk)
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#262A32] bg-[#0B0C0E] text-xs text-[#D4AF37] hover:border-[#D4AF37] cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      {editingBookingId === bk.id ? 'Close' : 'Delivery & Price'}
                    </button>
                  </div>
                </div>

                {bk.delivery && (bk.delivery.trackingNumber || bk.delivery.expectedDeliveryDate) && (
                  <div className="text-xs text-[#868F9B] border-t border-[#262A32] pt-2 flex flex-wrap gap-x-4 gap-y-1">
                    <span>Delivery Status: {bk.delivery.deliveryStatus}</span>
                    {bk.delivery.expectedDeliveryDate && (
                      <span>Expected: {bk.delivery.expectedDeliveryDate}</span>
                    )}
                    {bk.delivery.trackingNumber && (
                      <span className="font-mono">Tracking: {bk.delivery.trackingNumber}</span>
                    )}
                    {bk.delivery.carrierOrDriver && (
                      <span>Driver: {bk.delivery.carrierOrDriver}</span>
                    )}
                  </div>
                )}

                {editingBookingId === bk.id && (
                  <form
                    onSubmit={(e) => handleSaveBookingDetails(e, bk.id)}
                    className="p-4 rounded-xl bg-[#0B0C0E] border border-[#262A32] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                  >
                    <div>
                      <label className="block text-[#868F9B] mb-1">Estimated Price (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={bkEstPrice}
                        onChange={(e) => setBkEstPrice(e.target.value)}
                        placeholder="e.g., 28500"
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Delivery Status</label>
                      <select
                        value={bkDelivStatus}
                        onChange={(e) => setBkDelivStatus(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      >
                        {WORKFLOW_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Tracking Number</label>
                      <input
                        type="text"
                        value={bkTrackNo}
                        onChange={(e) => setBkTrackNo(e.target.value)}
                        placeholder="e.g., RF-TRK-104"
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Expected Delivery Date</label>
                      <input
                        type="date"
                        value={bkExpDate}
                        onChange={(e) => setBkExpDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Actual Delivery Date</label>
                      <input
                        type="date"
                        value={bkActualDate}
                        onChange={(e) => setBkActualDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Carrier / Driver Info</label>
                      <input
                        type="text"
                        value={bkCarrier}
                        onChange={(e) => setBkCarrier(e.target.value)}
                        placeholder="Workshop Vehicle / Driver"
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[#868F9B] mb-1">Delivery Notes</label>
                      <input
                        type="text"
                        value={bkDelivNotes}
                        onChange={(e) => setBkDelivNotes(e.target.value)}
                        placeholder="Dispatch or site fitting remarks..."
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] font-semibold cursor-pointer"
                      >
                        Save Tracking
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="bg-[#121418] border border-[#262A32] rounded-xl p-8 text-sm text-[#868F9B]">
              No direct orders placed yet.
            </div>
          ) : (
            orders.map((ord) => (
              <div
                key={ord.id}
                className="bg-[#121418] border border-[#262A32] rounded-xl p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-mono font-semibold text-[#F4F5F7]">
                      {ord.orderNumber} · ₹{ord.totalInr.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-[#B8BFC9]">
                      {ord.customerName} ({ord.customerPhone}) — {ord.deliveryAddress},{' '}
                      {ord.city} {ord.pincode}
                    </p>
                    <p className="text-xs text-[#868F9B]">
                      {ord.paymentMethod} · Payment: {ord.paymentStatus}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={ord.orderStatus}
                      onChange={(e) => handleOrderStatus(ord.id, e.target.value)}
                      className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
                    >
                      {WORKFLOW_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        editingOrderId === ord.id
                          ? setEditingOrderId(null)
                          : openOrderEditor(ord)
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#262A32] bg-[#0B0C0E] text-xs text-[#D4AF37] hover:border-[#D4AF37] cursor-pointer"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      {editingOrderId === ord.id ? 'Close' : 'Delivery'}
                    </button>
                  </div>
                </div>

                <div className="text-xs text-[#868F9B] border-t border-[#262A32] pt-2 flex flex-wrap justify-between gap-2">
                  <span>
                    {ord.items
                      .map((i) => `${i.productName} × ${i.quantity}`)
                      .join(', ')}
                  </span>
                  {ord.delivery?.trackingNumber && (
                    <span className="font-mono text-[#D4AF37]">
                      Tracking: {ord.delivery.trackingNumber} ({ord.delivery.deliveryStatus})
                    </span>
                  )}
                </div>

                {editingOrderId === ord.id && (
                  <form
                    onSubmit={(e) => handleSaveOrderDetails(e, ord.id)}
                    className="p-4 rounded-xl bg-[#0B0C0E] border border-[#262A32] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                  >
                    <div>
                      <label className="block text-[#868F9B] mb-1">Payment Status</label>
                      <select
                        value={ordPaymentStatus}
                        onChange={(e) => setOrdPaymentStatus(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      >
                        <option value="PENDING">PENDING</option>
                        <option value="PAID">PAID</option>
                        <option value="FAILED">FAILED</option>
                        <option value="REFUNDED">REFUNDED</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Delivery Status</label>
                      <select
                        value={ordDelivStatus}
                        onChange={(e) => setOrdDelivStatus(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      >
                        {WORKFLOW_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Tracking Number</label>
                      <input
                        type="text"
                        value={ordTrackNo}
                        onChange={(e) => setOrdTrackNo(e.target.value)}
                        placeholder="e.g., RF-TRK-208"
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Expected Delivery Date</label>
                      <input
                        type="date"
                        value={ordExpDate}
                        onChange={(e) => setOrdExpDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Actual Delivery Date</label>
                      <input
                        type="date"
                        value={ordActualDate}
                        onChange={(e) => setOrdActualDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#868F9B] mb-1">Carrier / Driver</label>
                      <input
                        type="text"
                        value={ordCarrier}
                        onChange={(e) => setOrdCarrier(e.target.value)}
                        placeholder="Workshop Vehicle / Driver"
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[#868F9B] mb-1">Delivery Notes</label>
                      <input
                        type="text"
                        value={ordDelivNotes}
                        onChange={(e) => setOrdDelivNotes(e.target.value)}
                        placeholder="Dispatch / handover remarks..."
                        className="w-full px-3 py-2 rounded-lg bg-[#121418] border border-[#262A32] text-[#F4F5F7]"
                      />
                    </div>
                    <div className="flex items-end">
                      <button
                        type="submit"
                        className="w-full py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] font-semibold cursor-pointer"
                      >
                        Save Order Delivery
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: CUSTOMERS */}
      {activeTab === 'customers' && (
        <div className="bg-[#121418] border border-[#262A32] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#262A32] text-[#868F9B]">
              <tr>
                <th className="p-4">Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">Phone</th>
                <th className="p-4">Address</th>
                <th className="p-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2027] text-[#B8BFC9]">
              {customers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-[#868F9B]">
                    No registered customers yet.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id}>
                    <td className="p-4 font-medium text-[#F4F5F7]">{c.name}</td>
                    <td className="p-4">{c.email}</td>
                    <td className="p-4 font-mono tabular-nums">{c.phone}</td>
                    <td className="p-4">{c.address || '—'}</td>
                    <td className="p-4 font-mono">{c.createdAt}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: SETTINGS */}
      {activeTab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#F4F5F7]">
            Configurable Contact &amp; Business Settings
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">Business Name</label>
              <input
                type="text"
                required
                value={sBusinessName}
                onChange={(e) => setSBusinessName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">
                Opening Hours (Leave blank if not published)
              </label>
              <input
                type="text"
                value={sHours}
                onChange={(e) => setSHours(e.target.value)}
                placeholder="e.g., Mon–Sat: 9:00 AM – 8:00 PM"
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">Phone Number 1</label>
              <input
                type="tel"
                required
                value={sPhone1}
                onChange={(e) => setSPhone1(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">Phone Number 2</label>
              <input
                type="tel"
                required
                value={sPhone2}
                onChange={(e) => setSPhone2(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#B8BFC9] mb-1">Workshop Address</label>
            <input
              type="text"
              required
              value={sAddress}
              onChange={(e) => setSAddress(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">
                Instagram URL (Optional)
              </label>
              <input
                type="url"
                value={sInstagram}
                onChange={(e) => setSInstagram(e.target.value)}
                placeholder="https://instagram.com/..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">
                Facebook URL (Optional)
              </label>
              <input
                type="url"
                value={sFacebook}
                onChange={(e) => setSFacebook(e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#B8BFC9] mb-1">
              Additional Fabrication Work Description
            </label>
            <textarea
              rows={2}
              value={sAddSummary}
              onChange={(e) => setSAddSummary(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
            />
          </div>

          <button
            type="submit"
            className="px-6 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] cursor-pointer"
          >
            Save Website Settings
          </button>
        </form>
      )}

      {/* TAB: GALLERY MANAGEMENT */}
      {activeTab === 'gallery' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveGallery}
            className="lg:col-span-5 bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
                <h2 className="text-base font-semibold text-[#F4F5F7]">
                  {gEditingId ? 'Edit Gallery Image' : 'Upload Gallery Photos'}
                </h2>
              </div>
              {(gEditingId || gStagedFiles.length > 0) && (
                <button
                  type="button"
                  onClick={resetGalleryForm}
                  className="text-xs text-[#868F9B] hover:text-[#F4F5F7] inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Reset
                </button>
              )}
            </div>

            {!gEditingId ? (
              <div className="space-y-3">
                <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border border-dashed border-[#363C48] bg-[#0B0C0E] text-center hover:border-[#D4AF37] cursor-pointer transition-colors">
                  <Upload className="w-5 h-5 text-[#D4AF37]" />
                  <span className="text-xs font-medium text-[#F4F5F7]">
                    Select Multiple Fabrication Photos (JPG, PNG, WebP)
                  </span>
                  <span className="text-[11px] text-[#868F9B]">
                    Up to 20 photos per batch, max 8MB each
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleSelectGalleryFiles(e.target.files)}
                  />
                </label>

                {gStagedFiles.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-[#B8BFC9]">
                      Preview Before Publishing ({gStagedFiles.length} selected)
                    </p>
                    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                      {gStagedFiles.map((item, idx) => (
                        <div
                          key={item.previewUrl}
                          className="flex items-center gap-2 p-2 rounded-lg bg-[#0B0C0E] border border-[#262A32]"
                        >
                          <img
                            src={item.previewUrl}
                            alt={item.title}
                            className="w-12 h-12 rounded object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0 space-y-1">
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) => {
                                const val = e.target.value;
                                setGStagedFiles((prev) =>
                                  prev.map((f, i) => (i === idx ? { ...f, title: val } : f))
                                );
                              }}
                              placeholder="Photo title"
                              className="w-full px-2.5 py-1 rounded bg-[#121418] border border-[#262A32] text-xs text-[#F4F5F7]"
                            />
                            <select
                              value={item.category}
                              onChange={(e) => {
                                const catVal = e.target.value;
                                setGStagedFiles((prev) =>
                                  prev.map((f, i) => (i === idx ? { ...f, category: catVal } : f))
                                );
                              }}
                              className="w-full px-2 py-1 rounded bg-[#121418] border border-[#262A32] text-[11px] text-[#B8BFC9]"
                            >
                              {GALLERY_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeStagedGalleryFile(idx)}
                            className="p-1.5 text-[#868F9B] hover:text-red-400 cursor-pointer"
                            aria-label="Remove staged photo"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <SafeImage
                  src={gEditUrl}
                  alt={gTitle}
                  className="w-full h-44 rounded-xl object-cover bg-[#0B0C0E] border border-[#262A32]"
                />
                <input
                  type="text"
                  required
                  value={gTitle}
                  onChange={(e) => setGTitle(e.target.value)}
                  placeholder="Image Title *"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
                />
              </div>
            )}

            {!gEditingId && gStagedFiles.length <= 1 && (
              <div>
                <label className="block text-xs text-[#B8BFC9] mb-1">
                  Image Title {gStagedFiles.length === 1 ? '(Optional override)' : ''}
                </label>
                <input
                  type="text"
                  value={gTitle}
                  onChange={(e) => setGTitle(e.target.value)}
                  placeholder="e.g., Heavy Steel Main Gate — Sundargarh"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">
                {gEditingId ? 'Category *' : 'Default Category for New Photos *'}
              </label>
              <select
                value={gCategory}
                onChange={(e) => {
                  const newCat = e.target.value;
                  setGCategory(newCat);
                  if (!gEditingId && gStagedFiles.length > 0) {
                    setGStagedFiles((prev) =>
                      prev.map((f) => ({ ...f, category: newCat }))
                    );
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              >
                {GALLERY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">
                Description
              </label>
              <textarea
                rows={3}
                value={gDesc}
                onChange={(e) => setGDesc(e.target.value)}
                placeholder="Material, finish, or fabrication details..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#B8BFC9] cursor-pointer">
              <input
                type="checkbox"
                checked={gPublished}
                onChange={(e) => setGPublished(e.target.checked)}
                className="accent-[#D4AF37]"
              />
              Publish immediately to public Gallery
            </label>

            <button
              type="submit"
              disabled={gUploading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] disabled:opacity-50 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {gUploading
                ? 'Uploading Images...'
                : gEditingId
                ? 'Save Image Changes'
                : 'Upload & Save to Gallery'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {galleryImages.map((img) => (
              <div
                key={img.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#121418] border border-[#262A32] rounded-xl p-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <SafeImage
                    src={img.mediaUrl}
                    alt={img.title}
                    className="w-16 h-14 rounded-lg object-cover shrink-0 bg-[#0B0C0E]"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#F4F5F7] truncate">
                      {img.title}
                    </p>
                    <p className="text-xs text-[#868F9B] truncate">
                      {img.category} · {img.published ? 'Published' : 'Unpublished (Draft)'} ·{' '}
                      {img.storageProvider}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleGalleryPublish(img)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#262A32] text-xs text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
                  >
                    {img.published ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Unpublish
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-[#D4AF37]" /> Publish
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetGalleryForm();
                      setGEditingId(img.id);
                      setGTitle(img.title);
                      setGDesc(img.description);
                      setGCategory(img.category);
                      setGPublished(img.published);
                      setGEditUrl(img.mediaUrl);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#262A32] text-xs text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteGallery(img.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-900/50 text-xs text-red-400 hover:bg-red-950/40 cursor-pointer"
                    aria-label={`Delete ${img.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: VIDEO MANAGEMENT */}
      {activeTab === 'videos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveVideo}
            className="lg:col-span-5 bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-[#D4AF37]" />
                <h2 className="text-base font-semibold text-[#F4F5F7]">
                  {vEditingId ? 'Edit Workshop Video' : 'Upload Workshop Videos'}
                </h2>
              </div>
              {(vEditingId || vStagedVideos.length > 0 || vMediaUrl) && (
                <button
                  type="button"
                  onClick={resetVideoForm}
                  className="text-xs text-[#868F9B] hover:text-[#F4F5F7] inline-flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Reset
                </button>
              )}
            </div>

            {!vEditingId ? (
              <div className="space-y-3">
                <label className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border border-dashed border-[#363C48] bg-[#0B0C0E] text-center hover:border-[#D4AF37] cursor-pointer transition-colors">
                  <Upload className="w-5 h-5 text-[#D4AF37]" />
                  <span className="text-xs font-medium text-[#F4F5F7]">
                    Select Multiple Workshop Videos (MP4, WebM, MOV)
                  </span>
                  <span className="text-[11px] text-[#868F9B]">
                    Up to 10 videos per batch, max 80MB each
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => handleSelectVideoFiles(e.target.files)}
                  />
                </label>

                {vStagedVideos.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-[#B8BFC9]">
                      Video Previews ({vStagedVideos.length} selected)
                    </p>
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {vStagedVideos.map((vidItem, idx) => (
                        <div
                          key={vidItem.previewUrl}
                          className="p-2.5 rounded-xl bg-[#0B0C0E] border border-[#262A32] space-y-2"
                        >
                          <div className="aspect-video w-full rounded-lg overflow-hidden bg-black">
                            <video
                              src={vidItem.previewUrl}
                              controls
                              playsInline
                              className="w-full h-full object-contain"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 min-w-0 space-y-1">
                              <input
                                type="text"
                                required
                                value={vidItem.title}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setVStagedVideos((prev) =>
                                    prev.map((v, i) => (i === idx ? { ...v, title: val } : v))
                                  );
                                }}
                                placeholder="Video title *"
                                className="w-full px-2.5 py-1 rounded bg-[#121418] border border-[#262A32] text-xs text-[#F4F5F7]"
                              />
                              <select
                                value={vidItem.category}
                                onChange={(e) => {
                                  const catVal = e.target.value;
                                  setVStagedVideos((prev) =>
                                    prev.map((v, i) => (i === idx ? { ...v, category: catVal } : v))
                                  );
                                }}
                                className="w-full px-2 py-1 rounded bg-[#121418] border border-[#262A32] text-[11px] text-[#B8BFC9]"
                              >
                                {VIDEO_CATEGORIES.map((cat) => (
                                  <option key={cat} value={cat}>
                                    {cat}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <button
                              type="button"
                              onClick={() => removeStagedVideo(idx)}
                              className="p-1.5 text-[#868F9B] hover:text-red-400 cursor-pointer shrink-0"
                              aria-label="Remove staged video"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              vMediaUrl && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#B8BFC9]">Video Preview</p>
                  <div className="aspect-video w-full rounded-xl overflow-hidden bg-black border border-[#262A32]">
                    <video
                      src={vMediaUrl}
                      poster={vThumbnailUrl || undefined}
                      controls
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              )
            )}

            {(vEditingId || vStagedVideos.length <= 1) && (
              <div>
                <label className="block text-xs text-[#B8BFC9] mb-1">
                  Video Title {vEditingId ? '*' : vStagedVideos.length === 1 ? '(Optional override)' : '*'}
                </label>
                <input
                  type="text"
                  required={Boolean(vEditingId) || vStagedVideos.length === 0}
                  value={vTitle}
                  onChange={(e) => setVTitle(e.target.value)}
                  placeholder="e.g., Steel Gate Arc Welding at Sundargarh Workshop"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">
                {vEditingId ? 'Video Category *' : 'Default Category for New Videos *'}
              </label>
              <select
                value={vCategory}
                onChange={(e) => {
                  const newCat = e.target.value;
                  setVCategory(newCat);
                  if (!vEditingId && vStagedVideos.length > 0) {
                    setVStagedVideos((prev) => prev.map((v) => ({ ...v, category: newCat })));
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              >
                {VIDEO_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[#B8BFC9]">
                Thumbnail Image (Upload or Select)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={vThumbnailUrl}
                  onChange={(e) => setVThumbnailUrl(e.target.value)}
                  placeholder="/uploads/... or select below"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4AF37]/50 bg-[#0B0C0E] text-xs font-medium text-[#D4AF37] cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  Thumb
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file, setVThumbnailUrl);
                    }}
                  />
                </label>
              </div>
              {galleryImages.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) setVThumbnailUrl(e.target.value);
                  }}
                  aria-label="Select existing gallery thumbnail"
                  className="w-full px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#B8BFC9]"
                >
                  <option value="">Or pick thumbnail from Gallery...</option>
                  {galleryImages.map((gi) => (
                    <option key={gi.id} value={gi.mediaUrl}>
                      {gi.title} ({gi.category})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs text-[#B8BFC9] mb-1">Description</label>
              <textarea
                rows={3}
                value={vDesc}
                onChange={(e) => setVDesc(e.target.value)}
                placeholder="Describe the fabrication process shown in this video..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#B8BFC9] cursor-pointer">
              <input
                type="checkbox"
                checked={vPublished}
                onChange={(e) => setVPublished(e.target.checked)}
                className="accent-[#D4AF37]"
              />
              Publish immediately to Our Workshop Videos page
            </label>

            <button
              type="submit"
              disabled={vUploading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] disabled:opacity-50 cursor-pointer"
            >
              <Film className="w-4 h-4" />
              {vUploading
                ? 'Uploading Video...'
                : vEditingId
                ? 'Save Video Changes'
                : 'Upload & Save Video'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {workshopVideos.length === 0 ? (
              <div className="bg-[#121418] border border-[#262A32] rounded-xl p-8 text-center text-sm text-[#868F9B]">
                No workshop videos uploaded yet. Upload your first real fabrication clip on
                the left.
              </div>
            ) : (
              workshopVideos.map((vid) => (
                <div
                  key={vid.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#121418] border border-[#262A32] rounded-xl p-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {vid.thumbnailUrl ? (
                      <SafeImage
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        className="w-20 h-14 rounded-lg object-cover shrink-0 bg-[#0B0C0E]"
                      />
                    ) : (
                      <div className="w-20 h-14 rounded-lg bg-[#0B0C0E] border border-[#262A32] flex items-center justify-center shrink-0">
                        <Film className="w-5 h-5 text-[#D4AF37]" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F4F5F7] truncate">
                        {vid.title}
                      </p>
                      <p className="text-xs text-[#868F9B] truncate">
                        {vid.category} · {vid.published ? 'Published' : 'Unpublished (Draft)'}{' '}
                        · {vid.storageProvider}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleVideoPublish(vid)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#262A32] text-xs text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
                    >
                      {vid.published ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" /> Unpublish
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-[#D4AF37]" /> Publish
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetVideoForm();
                        setVEditingId(vid.id);
                        setVTitle(vid.title);
                        setVDesc(vid.description);
                        setVCategory(vid.category);
                        setVPublished(vid.published);
                        setVMediaUrl(vid.mediaUrl);
                        setVThumbnailUrl(vid.thumbnailUrl);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#262A32] text-xs text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteVideo(vid.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-900/50 text-xs text-red-400 hover:bg-red-950/40 cursor-pointer"
                      aria-label={`Delete ${vid.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
