import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.ts';
import type {
  CartItem,
  Category,
  GalleryImageItem,
  Product,
  ProjectItem,
  SiteSettings,
  SupabaseHealthStatus,
  UserProfile,
  WorkshopVideoItem,
} from '../types.ts';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

interface AppContextValue {
  loading: boolean;
  settings: SiteSettings;
  supabaseStatus: SupabaseHealthStatus | null;
  refreshSupabaseStatus: () => Promise<SupabaseHealthStatus | null>;
  categories: Category[];
  products: Product[];
  projects: ProjectItem[];
  galleryImages: GalleryImageItem[];
  workshopVideos: WorkshopVideoItem[];
  refreshCatalog: () => Promise<void>;
  token: string | null;
  user: UserProfile | null;
  setSession: (token: string, user: UserProfile) => void;
  syncSupabaseSession: (
    accessToken: string,
    profile?: {
      name?: string;
      phone?: string;
      address?: string;
      city?: string;
      pincode?: string;
    }
  ) => Promise<UserProfile | null>;
  logout: () => Promise<void>;
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, selectedOptions?: string) => void;
  updateCartQty: (productId: number, selectedOptions: string, qty: number) => void;
  removeFromCart: (productId: number, selectedOptions: string) => void;
  clearCart: () => void;
  cartSubtotal: number;
  cartCount: number;
  notify: (text: string, tone?: 'success' | 'error' | 'info') => void;
  buildWhatsAppUrl: (phone: string, message: string) => string;
  buildGoogleMapsUrl: () => string;
}

const DEFAULT_SETTINGS: SiteSettings = {
  businessName: 'RAZA FABRICATION',
  address: 'Rangadibba, Regent Market, District Sundargarh, Odisha, India',
  phone1: '8917446895',
  phone2: '8797174619',
  openingHours: '',
  instagramUrl: '',
  facebookUrl: '',
  additionalServicesSummary:
    'Custom steel and iron fabrication solutions beyond standard gates, grills, and swings — configurable directly by the workshop owner.',
  razorpayConfigured: false,
  cloudinaryConfigured: false,
  supabaseConfigured: false,
  supabaseTablesReady: false,
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseHealthStatus | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [galleryImages, setGalleryImages] = useState<GalleryImageItem[]>([]);
  const [workshopVideos, setWorkshopVideos] = useState<WorkshopVideoItem[]>([]);

  // Auth token kept strictly in JS memory
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (text: string, tone: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const refreshCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load catalog');
      const data = await res.json();
      setSettings(data.settings || DEFAULT_SETTINGS);
      if (data.supabaseStatus) setSupabaseStatus(data.supabaseStatus);
      setCategories(data.categories || []);
      setProducts(data.products || []);
      setProjects(data.projects || []);
      setGalleryImages(data.galleryImages || []);
      setWorkshopVideos(data.workshopVideos || []);
    } catch {
      // Keep existing state if transient network error
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshSupabaseStatus = useCallback(async (): Promise<SupabaseHealthStatus | null> => {
    try {
      const res = await fetch('/api/supabase/health?refresh=1');
      if (!res.ok) return null;
      const status = (await res.json()) as SupabaseHealthStatus;
      setSupabaseStatus(status);
      return status;
    } catch {
      return null;
    }
  }, []);

  const syncSupabaseSession = useCallback(
    async (
      accessToken: string,
      profile?: {
        name?: string;
        phone?: string;
        address?: string;
        city?: string;
        pincode?: string;
      }
    ): Promise<UserProfile | null> => {
      try {
        const res = await fetch('/api/auth/supabase-sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify(profile || {}),
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data.user) {
          setToken(accessToken);
          setUser(data.user);
          return data.user as UserProfile;
        }
        return null;
      } catch {
        return null;
      }
    },
    []
  );

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active || !data.session?.access_token) return;
      const meta = (data.session.user?.user_metadata || {}) as Record<string, string>;
      syncSupabaseSession(data.session.access_token, {
        name: meta.full_name || meta.name,
        phone: meta.phone,
        address: meta.address,
        city: meta.city,
        pincode: meta.pincode,
      });
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'SIGNED_OUT') {
        setUser((prev) => {
          if (prev?.authProvider === 'local') return prev;
          setToken(null);
          return null;
        });
      } else if (
        (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') &&
        session?.access_token
      ) {
        const meta = (session.user?.user_metadata || {}) as Record<string, string>;
        syncSupabaseSession(session.access_token, {
          name: meta.full_name || meta.name,
          phone: meta.phone,
          address: meta.address,
          city: meta.city,
          pincode: meta.pincode,
        });
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [syncSupabaseSession]);

  const setSession = useCallback((newToken: string, newUser: UserProfile) => {
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore signOut error when clearing local state
      }
    }
    setToken(null);
    setUser(null);
    notify('Signed out successfully.', 'info');
  }, [notify]);

  const addToCart = useCallback(
    (product: Product, quantity = 1, selectedOptions = '') => {
      if (product.pricingType !== 'FIXED' || !product.priceInr) {
        notify('This design uses custom quotation pricing. Please request a quote.', 'info');
        return;
      }
      setCart((prev) => {
        const idx = prev.findIndex(
          (c) => c.product.id === product.id && c.selectedOptions === selectedOptions
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
          return next;
        }
        return [...prev, { product, quantity, selectedOptions }];
      });
      notify(`Added "${product.name}" to your cart.`, 'success');
    },
    [notify]
  );

  const updateCartQty = useCallback(
    (productId: number, selectedOptions: string, qty: number) => {
      if (qty <= 0) {
        setCart((prev) =>
          prev.filter(
            (c) => !(c.product.id === productId && c.selectedOptions === selectedOptions)
          )
        );
        return;
      }
      setCart((prev) =>
        prev.map((c) =>
          c.product.id === productId && c.selectedOptions === selectedOptions
            ? { ...c, quantity: Math.min(50, qty) }
            : c
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: number, selectedOptions: string) => {
    setCart((prev) =>
      prev.filter(
        (c) => !(c.product.id === productId && c.selectedOptions === selectedOptions)
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const cartSubtotal = cart.reduce(
    (sum, item) => sum + (item.product.priceInr || 0) * item.quantity,
    0
  );
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const buildWhatsAppUrl = useCallback((phone: string, message: string) => {
    const digits = phone.replace(/\D/g, '').slice(-10);
    return `https://wa.me/91${digits}?text=${encodeURIComponent(message)}`;
  }, []);

  const buildGoogleMapsUrl = useCallback(() => {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      `${settings.businessName}, ${settings.address}`
    )}`;
  }, [settings.businessName, settings.address]);

  return (
    <AppContext.Provider
      value={{
        loading,
        settings,
        supabaseStatus,
        refreshSupabaseStatus,
        categories,
        products,
        projects,
        galleryImages,
        workshopVideos,
        refreshCatalog,
        token,
        user,
        setSession,
        syncSupabaseSession,
        logout,
        cart,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        cartSubtotal,
        cartCount,
        notify,
        buildWhatsAppUrl,
        buildGoogleMapsUrl,
      }}
    >
      {children}

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-lg border text-sm font-medium shadow-lg backdrop-blur-md transition-all ${
                t.tone === 'success'
                  ? 'bg-[#121418]/95 border-[#D4AF37]/60 text-[#F4F5F7]'
                  : t.tone === 'error'
                  ? 'bg-[#1F1214]/95 border-red-500/60 text-red-100'
                  : 'bg-[#121418]/95 border-[#3A404D] text-[#F4F5F7]'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
