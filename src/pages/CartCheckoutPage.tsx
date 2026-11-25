import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Minus,
  Plus,
  Trash2,
  CheckCircle2,
  CreditCard,
  Truck,
  ShoppingBag,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import type { OrderItem } from '../types.ts';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface ConfirmedOrderSummary {
  orderNumber: string;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  deliveryAddress?: string;
  city?: string;
  pincode?: string;
  totalInr: number;
  items: OrderItem[];
}

export function CartCheckoutPage() {
  const {
    cart,
    updateCartQty,
    removeFromCart,
    clearCart,
    cartSubtotal,
    user,
    token,
    settings,
    notify,
  } = useApp();

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || 'Sundargarh');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'RAZORPAY'>('COD');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<ConfirmedOrderSummary | null>(
    null
  );

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;

    const itemsPayload = cart.map((c) => ({
      productId: c.product.id,
      quantity: c.quantity,
      selectedOptions: c.selectedOptions,
    }));

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    setPlacingOrder(true);
    try {
      if (paymentMethod === 'COD') {
        const res = await fetch('/api/orders/cod', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            customerName,
            customerPhone,
            customerEmail,
            deliveryAddress,
            city,
            pincode,
            items: itemsPayload,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not place COD order');
        clearCart();
        setConfirmedOrder(data.order);
        notify(`Order ${data.order.orderNumber} confirmed!`, 'success');
      } else {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          throw new Error('Could not load Razorpay Checkout SDK.');
        }
        const createRes = await fetch('/api/orders/razorpay/create-order', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            customerName,
            customerPhone,
            customerEmail,
            deliveryAddress,
            city,
            pincode,
            items: itemsPayload,
          }),
        });
        const orderData = await createRes.json();
        if (!createRes.ok) {
          throw new Error(orderData.error || 'Unable to start Razorpay payment');
        }

        const rzp = new window.Razorpay({
          key: orderData.keyId,
          amount: orderData.amount,
          currency: orderData.currency,
          name: settings.businessName,
          description: `Order ${orderData.orderNumber}`,
          order_id: orderData.razorpayOrderId,
          prefill: {
            name: customerName,
            email: customerEmail,
            contact: customerPhone,
          },
          handler: async (response: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            const verifyRes = await fetch('/api/orders/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              notify(verifyData.error || 'Payment verification failed.', 'error');
              return;
            }
            clearCart();
            setConfirmedOrder(verifyData.order);
            notify('Payment verified and order confirmed!', 'success');
          },
        });
        rzp.open();
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Checkout failed', 'error');
    } finally {
      setPlacingOrder(false);
    }
  }

  if (confirmedOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14 sm:py-20">
        <div className="bg-[#121418] border border-[#D4AF37]/50 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-7 h-7 text-[#D4AF37] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                Order Confirmed
              </p>
              <h1 className="font-display text-2xl font-bold text-[#F4F5F7] mt-1">
                Order #{confirmedOrder.orderNumber}
              </h1>
              <p className="text-sm text-[#B8BFC9] mt-1">
                Payment: {confirmedOrder.paymentMethod} ({confirmedOrder.paymentStatus}) ·
                Status: {confirmedOrder.orderStatus}
              </p>
              {confirmedOrder.deliveryAddress && (
                <p className="text-xs text-[#868F9B] mt-1">
                  Delivery to: {confirmedOrder.deliveryAddress}, {confirmedOrder.city}{' '}
                  {confirmedOrder.pincode}
                </p>
              )}
            </div>
          </div>

          <div className="border-t border-b border-[#262A32] py-4 space-y-2.5">
            {confirmedOrder.items.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between text-sm text-[#B8BFC9]"
              >
                <span>
                  {item.productName} × {item.quantity}
                </span>
                <span className="font-mono tabular-nums text-[#F4F5F7]">
                  ₹{(item.unitPriceInr * item.quantity).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between text-base font-bold text-[#F4F5F7]">
            <span>Total Amount</span>
            <span className="font-mono tabular-nums">
              ₹{confirmedOrder.totalInr.toLocaleString('en-IN')}
            </span>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/account"
              className="px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold"
            >
              Track Order
            </Link>
            <Link
              to="/services"
              className="px-5 py-2.5 rounded-lg border border-[#262A32] text-xs font-medium text-[#F4F5F7]"
            >
              Continue Browsing
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="pb-6 border-b border-[#262A32]">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
          Cart &amp; Checkout
        </p>
        <h1 className="font-display text-3xl font-bold text-[#F4F5F7] mt-1">
          Shopping Cart
        </h1>
      </div>

      {cart.length === 0 ? (
        <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-10 text-center space-y-4">
          <ShoppingBag className="w-10 h-10 text-[#D4AF37]/70 mx-auto" />
          <h2 className="text-lg font-semibold text-[#F4F5F7]">Your cart is empty</h2>
          <p className="text-sm text-[#868F9B] max-w-md mx-auto">
            Fixed-price ready-made products added by the shop owner can be ordered here.
            For made-to-measure gates, grills, or decorative swings, request a custom
            quote.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              to="/services"
              className="px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold"
            >
              Browse Designs
            </Link>
            <Link
              to="/quote"
              className="px-5 py-2.5 rounded-lg border border-[#262A32] text-xs font-medium text-[#F4F5F7]"
            >
              Request Custom Quote
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Cart Items */}
          <div className="lg:col-span-7 space-y-4">
            {cart.map((item) => (
              <div
                key={`${item.product.id}-${item.selectedOptions}`}
                className="flex flex-col sm:flex-row gap-4 bg-[#121418] border border-[#262A32] rounded-xl p-4"
              >
                <SafeImage
                  src={item.product.imageUrl}
                  alt={item.product.name}
                  className="w-full sm:w-28 h-24 rounded-lg object-cover bg-[#0B0C0E] shrink-0"
                />
                <div className="flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[#F4F5F7]">
                      {item.product.name}
                    </h3>
                    <p className="text-xs text-[#868F9B] mt-0.5">
                      {item.product.material}
                      {item.selectedOptions ? ` · ${item.selectedOptions}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center border border-[#262A32] rounded-lg bg-[#0B0C0E]">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(
                            item.product.id,
                            item.selectedOptions,
                            item.quantity - 1
                          )
                        }
                        className="p-2 text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2.5 text-xs font-mono tabular-nums text-[#F4F5F7]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(
                            item.product.id,
                            item.selectedOptions,
                            item.quantity + 1
                          )
                        }
                        className="p-2 text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="text-sm font-mono font-semibold tabular-nums text-[#F4F5F7]">
                        ₹
                        {(
                          (item.product.priceInr || 0) * item.quantity
                        ).toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          removeFromCart(item.product.id, item.selectedOptions)
                        }
                        className="text-[#868F9B] hover:text-red-400 cursor-pointer"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Checkout Form */}
          <form
            onSubmit={handleCheckout}
            className="lg:col-span-5 bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-5"
          >
            <h2 className="text-lg font-semibold text-[#F4F5F7]">
              Delivery &amp; Payment
            </h2>

            <div className="space-y-3">
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Full Name *"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Mobile Number *"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] font-mono"
                />
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email (Optional)"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
                />
              </div>
              <textarea
                required
                rows={2}
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Complete Delivery / Site Address *"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City / District *"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7]"
                />
                <input
                  type="text"
                  required
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="PIN Code *"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] font-mono"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#262A32]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B8BFC9]">
                Payment Method
              </p>

              <label className="flex items-center gap-3 p-3 rounded-lg border border-[#262A32] bg-[#0B0C0E] cursor-pointer">
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                  className="accent-[#D4AF37]"
                />
                <Truck className="w-4 h-4 text-[#D4AF37]" />
                <span className="text-xs font-medium text-[#F4F5F7]">
                  Cash on Delivery (Pay at Delivery / Workshop)
                </span>
              </label>

              <label
                className={`flex items-center gap-3 p-3 rounded-lg border border-[#262A32] bg-[#0B0C0E] ${
                  settings.razorpayConfigured
                    ? 'cursor-pointer'
                    : 'opacity-60 cursor-not-allowed'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  disabled={!settings.razorpayConfigured}
                  checked={paymentMethod === 'RAZORPAY'}
                  onChange={() => setPaymentMethod('RAZORPAY')}
                  className="accent-[#D4AF37]"
                />
                <CreditCard className="w-4 h-4 text-[#D4AF37]" />
                <div className="text-xs">
                  <span className="font-medium text-[#F4F5F7] block">
                    Online Payment (Razorpay UPI / Cards / NetBanking)
                  </span>
                  {!settings.razorpayConfigured && (
                    <span className="text-[#868F9B]">
                      Requires RAZORPAY_KEY_ID &amp; RAZORPAY_KEY_SECRET in server secrets
                    </span>
                  )}
                </div>
              </label>
            </div>

            <div className="pt-3 border-t border-[#262A32] space-y-2 text-sm">
              <div className="flex justify-between text-[#B8BFC9]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">
                  ₹{cartSubtotal.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#F4F5F7]">
                <span>Total</span>
                <span className="font-mono tabular-nums text-[#D4AF37]">
                  ₹{cartSubtotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={placingOrder}
              className="w-full py-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C558] disabled:opacity-50 cursor-pointer"
            >
              {placingOrder
                ? 'Processing...'
                : paymentMethod === 'COD'
                ? 'Place Cash on Delivery Order'
                : 'Pay Securely with Razorpay'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
