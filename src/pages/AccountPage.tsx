import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LogOut,
  Package,
  Search,
  UserCheck,
  CalendarCheck,
  Truck,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { BookingRecord, DeliveryDetailRecord, OrderRecord } from '../types.ts';

function DeliveryTrackingBlock({
  delivery,
  fallbackAddress,
  fallbackCity,
  fallbackPincode,
}: {
  delivery?: DeliveryDetailRecord | null;
  fallbackAddress?: string;
  fallbackCity?: string;
  fallbackPincode?: string;
}) {
  const addr =
    delivery?.addressLine ||
    [fallbackAddress, fallbackCity, fallbackPincode].filter(Boolean).join(', ');
  return (
    <div className="p-3.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] space-y-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#D4AF37]">
          <Truck className="w-3.5 h-3.5" />
          Delivery Status: {delivery?.deliveryStatus || 'Pending'}
        </span>
        {delivery?.trackingNumber && (
          <span className="font-mono text-[#F4F5F7]">
            Tracking #{delivery.trackingNumber}
          </span>
        )}
      </div>

      {addr && (
        <p className="text-[#B8BFC9]">
          Address: {addr}
          {delivery?.city && !addr.includes(delivery.city)
            ? `, ${delivery.city} ${delivery.pincode || ''}`
            : ''}
        </p>
      )}

      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[#868F9B]">
        {delivery?.expectedDeliveryDate && (
          <span>
            Expected Date:{' '}
            <strong className="text-[#F4F5F7] font-mono">
              {delivery.expectedDeliveryDate}
            </strong>
          </span>
        )}
        {delivery?.actualDeliveryDate && (
          <span>
            Delivered On:{' '}
            <strong className="text-[#F4F5F7] font-mono">
              {delivery.actualDeliveryDate}
            </strong>
          </span>
        )}
        {delivery?.carrierOrDriver && (
          <span>
            Carrier/Driver:{' '}
            <strong className="text-[#F4F5F7]">{delivery.carrierOrDriver}</strong>
          </span>
        )}
      </div>
      {delivery?.deliveryNotes && (
        <p className="text-[#868F9B]">Note: {delivery.deliveryNotes}</p>
      )}
    </div>
  );
}

export function AccountPage() {
  const { user, token, setSession, logout, notify } = useApp();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || 'Sundargarh');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [saving, setSaving] = useState(false);

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [historyTab, setHistoryTab] = useState<'orders' | 'bookings'>('bookings');

  // Public Order / Booking Tracker
  const [trackType, setTrackType] = useState<'ORDER' | 'BOOKING'>('ORDER');
  const [trackCode, setTrackCode] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackedOrder, setTrackedOrder] = useState<Partial<OrderRecord> | null>(null);
  const [trackedBooking, setTrackedBooking] = useState<Partial<BookingRecord> | null>(null);
  const [trackError, setTrackError] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setAddress(user.address || '');
      setCity(user.city || 'Sundargarh');
      setPincode(user.pincode || '');
    }
  }, [user]);

  useEffect(() => {
    async function loadCustomerHistory() {
      if (!token || !user || user.role === 'ADMIN') return;
      setLoadingData(true);
      try {
        const [ordersRes, bookingsRes] = await Promise.all([
          fetch('/api/orders/my', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/bookings/my', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        if (ordersRes.ok) {
          const data = await ordersRes.json();
          setOrders(data.orders || []);
        }
        if (bookingsRes.ok) {
          const data = await bookingsRes.json();
          setBookings(data.bookings || []);
        }
      } finally {
        setLoadingData(false);
      }
    }
    loadCustomerHistory();
  }, [token, user]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, phone, address, city, pincode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update profile');
      setSession(token, data.user);
      notify('Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleTrackLookup(e: React.FormEvent) {
    e.preventDefault();
    setTrackError('');
    setTrackedOrder(null);
    setTrackedBooking(null);

    const code = trackCode.trim().toUpperCase();
    const isBookingLookup = trackType === 'BOOKING' || code.startsWith('BK-');

    try {
      const url = isBookingLookup
        ? `/api/bookings/${encodeURIComponent(code)}/track?phone=${encodeURIComponent(trackPhone.trim())}`
        : `/api/orders/${encodeURIComponent(code)}/track?phone=${encodeURIComponent(trackPhone.trim())}`;
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Record not found');
      if (isBookingLookup) {
        setTrackedBooking(data.booking);
      } else {
        setTrackedOrder(data.order);
      }
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Lookup failed');
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#262A32]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            Customer Portal
          </p>
          <h1 className="font-display text-3xl font-bold text-[#F4F5F7] mt-1">
            {user ? `Welcome, ${user.name}` : 'Bookings, Orders & Delivery Tracking'}
          </h1>
        </div>

        {user ? (
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        ) : (
          <Link
            to="/login"
            className="px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold"
          >
            Login / Register
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Profile or Track Order/Booking */}
        <div className="lg:col-span-5 space-y-6">
          {user && user.role === 'CUSTOMER' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#D4AF37]" />
                <h2 className="text-base font-semibold text-[#F4F5F7]">
                  Manage Contact &amp; Address
                </h2>
              </div>

              <div>
                <label className="block text-xs text-[#B8BFC9] mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#B8BFC9] mb-1">Phone</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-[#B8BFC9] mb-1">Delivery Address</label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#B8BFC9] mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#B8BFC9] mb-1">PIN Code</label>
                  <input
                    type="text"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          )}

          {/* Track Order or Booking */}
          <form
            onSubmit={handleTrackLookup}
            className="bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Search className="w-4 h-4 text-[#D4AF37]" />
                <h2 className="text-base font-semibold text-[#F4F5F7]">
                  Track Status &amp; Delivery
                </h2>
              </div>

              <div className="inline-grid grid-cols-2 p-0.5 rounded-lg bg-[#0B0C0E] border border-[#262A32]">
                <button
                  type="button"
                  onClick={() => {
                    setTrackType('ORDER');
                    setTrackError('');
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                    trackType === 'ORDER'
                      ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                      : 'text-[#868F9B]'
                  }`}
                >
                  Order #
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTrackType('BOOKING');
                    setTrackError('');
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer ${
                    trackType === 'BOOKING'
                      ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                      : 'text-[#868F9B]'
                  }`}
                >
                  Booking ID
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={trackCode}
                onChange={(e) => setTrackCode(e.target.value)}
                placeholder={
                  trackType === 'BOOKING' ? 'Booking ID (BK-...)' : 'Order # (RF-...)'
                }
                className="px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] font-mono"
              />
              <input
                type="tel"
                required
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder="Phone number"
                className="px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] font-mono"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2 rounded-lg border border-[#262A32] bg-[#0B0C0E] text-xs font-semibold text-[#D4AF37] hover:border-[#D4AF37] cursor-pointer"
            >
              Check Status
            </button>

            {trackError && <p className="text-xs text-red-400">{trackError}</p>}

            {trackedOrder && (
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#D4AF37]/40 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#868F9B]">Order Number</span>
                  <span className="font-mono font-semibold text-[#F4F5F7]">
                    {trackedOrder.orderNumber}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#868F9B]">Order Status</span>
                  <span className="font-semibold text-[#D4AF37]">
                    {trackedOrder.orderStatus}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#868F9B]">Payment</span>
                  <span className="text-[#F4F5F7]">
                    {trackedOrder.paymentMethod} · {trackedOrder.paymentStatus}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#868F9B]">Total</span>
                  <span className="font-mono text-[#F4F5F7]">
                    ₹{Number(trackedOrder.totalInr || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                {trackedOrder.delivery && (
                  <DeliveryTrackingBlock delivery={trackedOrder.delivery} />
                )}
              </div>
            )}

            {trackedBooking && (
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#D4AF37]/40 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#868F9B]">Booking Code</span>
                  <span className="font-mono font-semibold text-[#F4F5F7]">
                    {trackedBooking.bookingCode}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#868F9B]">Product</span>
                  <span className="text-[#F4F5F7] font-medium">
                    {trackedBooking.productName} (×{trackedBooking.quantity})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#868F9B]">Booking Status</span>
                  <span className="font-semibold text-[#D4AF37]">
                    {trackedBooking.bookingStatus}
                  </span>
                </div>
                {trackedBooking.estimatedPriceInr && (
                  <div className="flex justify-between">
                    <span className="text-[#868F9B]">Estimated Price</span>
                    <span className="font-mono text-[#F4F5F7]">
                      ₹{Number(trackedBooking.estimatedPriceInr).toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                {trackedBooking.delivery && (
                  <DeliveryTrackingBlock delivery={trackedBooking.delivery} />
                )}
              </div>
            )}
          </form>
        </div>

        {/* Right: Customer Bookings & Orders History */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {historyTab === 'bookings' ? (
                <CalendarCheck className="w-5 h-5 text-[#D4AF37]" />
              ) : (
                <Package className="w-5 h-5 text-[#D4AF37]" />
              )}
              <h2 className="text-lg font-semibold text-[#F4F5F7]">
                Your Account History
              </h2>
            </div>

            {user && user.role === 'CUSTOMER' && (
              <div className="inline-grid grid-cols-2 p-1 rounded-lg bg-[#121418] border border-[#262A32]">
                <button
                  type="button"
                  onClick={() => setHistoryTab('bookings')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                    historyTab === 'bookings'
                      ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                      : 'text-[#B8BFC9]'
                  }`}
                >
                  Bookings ({bookings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryTab('orders')}
                  className={`px-3.5 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                    historyTab === 'orders'
                      ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                      : 'text-[#B8BFC9]'
                  }`}
                >
                  Orders ({orders.length})
                </button>
              </div>
            )}
          </div>

          {!user ? (
            <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm text-[#B8BFC9]">
                Sign in with your customer account to view your private fabrication bookings,
                orders, and live delivery tracking.
              </p>
              <Link
                to="/login"
                className="inline-block px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold"
              >
                Sign In
              </Link>
            </div>
          ) : loadingData ? (
            <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-8 text-sm text-[#868F9B]">
              Loading your bookings and orders...
            </div>
          ) : historyTab === 'bookings' ? (
            bookings.length === 0 ? (
              <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-8 text-center space-y-3">
                <p className="text-sm text-[#868F9B]">
                  You have not created any custom fabrication bookings yet.
                </p>
                <Link
                  to="/quote"
                  className="inline-block px-5 py-2.5 rounded-lg border border-[#262A32] text-xs font-medium text-[#F4F5F7]"
                >
                  Book Custom Fabrication
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {bookings.map((bk) => (
                  <div
                    key={bk.id}
                    className="bg-[#121418] border border-[#262A32] rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#262A32]">
                      <div>
                        <p className="text-sm font-mono font-semibold text-[#F4F5F7]">
                          {bk.bookingCode} · {bk.productName}
                        </p>
                        <p className="text-xs text-[#868F9B]">
                          {bk.createdAt} · Qty {bk.quantity}
                          {bk.dimensions ? ` · Size: ${bk.dimensions}` : ''}
                          {bk.material ? ` · ${bk.material}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#D4AF37]">
                        Status: {bk.bookingStatus}
                      </span>
                    </div>

                    {bk.estimatedPriceInr && (
                      <div className="flex justify-between text-xs text-[#B8BFC9]">
                        <span>Estimated / Agreed Price</span>
                        <span className="font-mono font-semibold text-[#F4F5F7]">
                          ₹{bk.estimatedPriceInr.toLocaleString('en-IN')}
                        </span>
                      </div>
                    )}

                    <DeliveryTrackingBlock
                      delivery={bk.delivery}
                      fallbackAddress={bk.deliveryAddress}
                      fallbackCity={bk.city}
                      fallbackPincode={bk.pincode}
                    />
                  </div>
                ))}
              </div>
            )
          ) : orders.length === 0 ? (
            <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-8 text-center space-y-3">
              <p className="text-sm text-[#868F9B]">You have not placed any direct orders yet.</p>
              <Link
                to="/services"
                className="inline-block px-5 py-2.5 rounded-lg border border-[#262A32] text-xs font-medium text-[#F4F5F7]"
              >
                Browse Designs
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <div
                  key={order.id}
                  className="bg-[#121418] border border-[#262A32] rounded-xl p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#262A32]">
                    <div>
                      <p className="text-sm font-mono font-semibold text-[#F4F5F7]">
                        {order.orderNumber}
                      </p>
                      <p className="text-xs text-[#868F9B]">
                        {order.createdAt} · {order.paymentMethod} ({order.paymentStatus})
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-[#D4AF37]">
                      Status: {order.orderStatus}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {order.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs text-[#B8BFC9]"
                      >
                        <span>
                          {item.productName} × {item.quantity}
                          {item.selectedOptions ? ` (${item.selectedOptions})` : ''}
                        </span>
                        <span className="font-mono tabular-nums text-[#F4F5F7]">
                          ₹{(item.unitPriceInr * item.quantity).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-[#1D2027] flex justify-between text-sm font-semibold text-[#F4F5F7]">
                    <span>Total</span>
                    <span className="font-mono tabular-nums">
                      ₹{order.totalInr.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <DeliveryTrackingBlock
                    delivery={order.delivery}
                    fallbackAddress={order.deliveryAddress}
                    fallbackCity={order.city}
                    fallbackPincode={order.pincode}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
