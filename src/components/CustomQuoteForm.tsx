import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Upload,
  Send,
  MessageCircle,
  CheckCircle2,
  CalendarCheck,
  MapPin,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import type { BookingRecord } from '../types.ts';

interface CustomQuoteFormProps {
  defaultProductId?: number;
  defaultProductName?: string;
  defaultPriceInr?: number | null;
  enquiryType?: 'QUOTE' | 'CONTACT';
  defaultMode?: 'QUOTE' | 'BOOKING';
  title?: string;
  subtitle?: string;
}

export function CustomQuoteForm({
  defaultProductId,
  defaultProductName = '',
  defaultPriceInr = null,
  enquiryType = 'QUOTE',
  defaultMode = 'QUOTE',
  title = 'Request a Custom Fabrication Quote or Book Order',
  subtitle = 'Share your measurements, material preference, and delivery address. Bookings generate a unique tracking code stored in your customer account.',
}: CustomQuoteFormProps) {
  const { settings, user, token, notify, buildWhatsAppUrl } = useApp();

  const [formMode, setFormMode] = useState<'QUOTE' | 'BOOKING'>(defaultMode);
  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [requiredProduct, setRequiredProduct] = useState(defaultProductName);
  const [dimensions, setDimensions] = useState('');
  const [materialPreference, setMaterialPreference] = useState('Stainless Steel (304 / 202)');
  const [quantity, setQuantity] = useState('1');
  const [deliveryAddress, setDeliveryAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || 'Sundargarh');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [preferredDate, setPreferredDate] = useState('');
  const [notes, setNotes] = useState('');
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<number | null>(null);
  const [submittedBooking, setSubmittedBooking] = useState<BookingRecord | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name || '');
      setCustomerPhone((prev) => prev || user.phone || '');
      setCustomerEmail((prev) => prev || user.email || '');
      setDeliveryAddress((prev) => prev || user.address || '');
      setCity((prev) => (prev && prev !== 'Sundargarh' ? prev : user.city || 'Sundargarh'));
      setPincode((prev) => prev || user.pincode || '');
    }
  }, [user]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !requiredProduct.trim()) {
      notify('Please enter your name, phone number, and required product.', 'error');
      return;
    }

    if (formMode === 'BOOKING' && deliveryAddress.trim().length < 5) {
      notify('Please enter a complete delivery / installation address for your booking.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (formMode === 'BOOKING') {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = `Bearer ${token}`;

        const res = await fetch('/api/bookings', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            productId: defaultProductId || null,
            productName: requiredProduct.trim(),
            dimensions: dimensions.trim(),
            material: materialPreference,
            quantity: Math.max(1, Number(quantity) || 1),
            estimatedPriceInr:
              defaultPriceInr && defaultPriceInr > 0
                ? defaultPriceInr * Math.max(1, Number(quantity) || 1)
                : null,
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            customerEmail: customerEmail.trim(),
            deliveryAddress: deliveryAddress.trim(),
            city: city.trim() || 'Sundargarh',
            pincode: pincode.trim(),
            preferredDate: preferredDate.trim(),
            notes: notes.trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Could not save fabrication booking');
        }
        setSubmittedBooking(data.booking);
        notify(`Booking ${data.booking.bookingCode} saved!`, 'success');
        return;
      }

      const formData = new FormData();
      formData.append('customerName', customerName.trim());
      formData.append('customerPhone', customerPhone.trim());
      formData.append('customerEmail', customerEmail.trim());
      if (defaultProductId) formData.append('productId', String(defaultProductId));
      if (defaultProductName) formData.append('productName', defaultProductName);
      formData.append('requiredProduct', requiredProduct.trim());
      formData.append('dimensions', dimensions.trim());
      formData.append('materialPreference', materialPreference);
      formData.append('quantity', String(Math.max(1, Number(quantity) || 1)));
      formData.append(
        'notes',
        [
          notes.trim(),
          deliveryAddress.trim()
            ? `Site/Delivery Address: ${deliveryAddress.trim()}, ${city.trim()}${
                pincode.trim() ? ` - ${pincode.trim()}` : ''
              }`
            : '',
        ]
          .filter(Boolean)
          .join(' | ')
      );
      formData.append('enquiryType', enquiryType);
      if (referenceFile) {
        formData.append('referenceImage', referenceFile);
      }

      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers,
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit enquiry');
      }
      setSubmittedId(data.id);
      notify('Your fabrication enquiry has been received.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Submission failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (submittedBooking) {
    const waText = `Hello RAZA FABRICATION, I booked "${submittedBooking.productName}" (Booking Code: ${submittedBooking.bookingCode}, Qty: ${submittedBooking.quantity}, Size: ${submittedBooking.dimensions || 'Standard'}). Delivery: ${submittedBooking.deliveryAddress}, ${submittedBooking.city}.`;
    return (
      <div className="bg-[#121418] border border-[#D4AF37]/50 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#D4AF37] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
              Booking Saved · Status: {submittedBooking.bookingStatus}
            </p>
            <h3 className="text-xl font-bold font-mono text-[#F4F5F7]">
              Booking ID: {submittedBooking.bookingCode}
            </h3>
            <p className="text-sm text-[#B8BFC9]">
              Thank you, {submittedBooking.customerName}. Your fabrication booking for{' '}
              <span className="text-[#F4F5F7] font-medium">
                {submittedBooking.productName}
              </span>{' '}
              (Qty {submittedBooking.quantity}) is recorded in our system.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-[#0B0C0E] border border-[#262A32] text-xs">
          <div>
            <span className="text-[#868F9B] block">Dimensions &amp; Material</span>
            <span className="text-[#F4F5F7] font-medium mt-0.5 block">
              {submittedBooking.dimensions || 'Custom / Workshop Visit'} ·{' '}
              {submittedBooking.material}
            </span>
          </div>
          <div>
            <span className="text-[#868F9B] block">Delivery Address</span>
            <span className="text-[#F4F5F7] font-medium mt-0.5 block">
              {submittedBooking.deliveryAddress}, {submittedBooking.city}{' '}
              {submittedBooking.pincode}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            to="/account"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] transition-colors"
          >
            Track Booking Status
          </Link>
          <a
            href={buildWhatsAppUrl(settings.phone1, waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#D4AF37]/50 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/10 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Share on WhatsApp ({settings.phone1})
          </a>
          <button
            type="button"
            onClick={() => {
              setSubmittedBooking(null);
              setNotes('');
            }}
            className="px-4 py-2.5 rounded-lg border border-[#262A32] text-xs font-medium text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
          >
            Create Another Booking
          </button>
        </div>
      </div>
    );
  }

  if (submittedId) {
    const waText = `Hello RAZA FABRICATION, I just submitted Quote Enquiry #${submittedId} for "${requiredProduct}" (${dimensions || 'custom size'}, ${materialPreference}).`;
    return (
      <div className="bg-[#121418] border border-[#D4AF37]/40 rounded-xl p-6 sm:p-8 space-y-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#D4AF37] shrink-0 mt-0.5" />
          <div>
            <h3 className="text-xl font-semibold text-[#F4F5F7]">
              Enquiry Submitted (#{submittedId})
            </h3>
            <p className="text-sm text-[#B8BFC9] mt-1">
              Thank you, {customerName}. We have recorded your requirements for{' '}
              <span className="text-[#F4F5F7] font-medium">{requiredProduct}</span>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <a
            href={buildWhatsAppUrl(settings.phone1, waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Send on WhatsApp ({settings.phone1})
          </a>
          <button
            type="button"
            onClick={() => {
              setSubmittedId(null);
              setNotes('');
              setReferenceFile(null);
            }}
            className="px-4 py-2.5 rounded-lg border border-[#262A32] text-xs font-medium text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
          >
            Submit Another Enquiry
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-[#121418] border border-[#262A32] rounded-xl p-6 sm:p-8 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-xl font-semibold text-[#F4F5F7]">{title}</h3>
          <p className="text-sm text-[#868F9B] mt-1">{subtitle}</p>
        </div>

        {enquiryType === 'QUOTE' && (
          <div className="inline-grid grid-cols-2 p-1 rounded-lg bg-[#0B0C0E] border border-[#262A32] shrink-0">
            <button
              type="button"
              onClick={() => setFormMode('QUOTE')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                formMode === 'QUOTE'
                  ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                  : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
              }`}
            >
              Quote Enquiry
            </button>
            <button
              type="button"
              onClick={() => setFormMode('BOOKING')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                formMode === 'BOOKING'
                  ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                  : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
              }`}
            >
              Book Fabrication
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
            Your Name *
          </label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="Full name"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
            Phone / WhatsApp Number *
          </label>
          <input
            type="tel"
            required
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder="10-digit mobile number"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] font-mono focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
            Email (Optional)
          </label>
          <input
            type="email"
            value={customerEmail}
            onChange={(e) => setCustomerEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
            Required Product / Work *
          </label>
          <input
            type="text"
            required
            value={requiredProduct}
            onChange={(e) => setRequiredProduct(e.target.value)}
            placeholder="e.g., Steel Canopy Swing, Iron Main Gate"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
            Dimensions (Width × Height)
          </label>
          <input
            type="text"
            value={dimensions}
            onChange={(e) => setDimensions(e.target.value)}
            placeholder="e.g., 10 ft wide x 7 ft high"
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
            Material Preference
          </label>
          <select
            value={materialPreference}
            onChange={(e) => setMaterialPreference(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="Stainless Steel (304 / 202)">Stainless Steel (304 / 202)</option>
            <option value="Heavy Mild Steel">Heavy Mild Steel</option>
            <option value="Wrought Iron & Solid Bars">Wrought Iron &amp; Solid Bars</option>
            <option value="Powder-Coated Steel">Powder-Coated Steel</option>
            <option value="Recommend Best Option">Recommend Best Option</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
            Quantity
          </label>
          <input
            type="number"
            min={1}
            max={100}
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] font-mono tabular-nums focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        {formMode === 'BOOKING' ? (
          <div>
            <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
              Preferred Delivery / Site Date (Optional)
            </label>
            <input
              type="date"
              value={preferredDate}
              onChange={(e) => setPreferredDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        ) : (
          <div>
            <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
              Reference Photograph (Optional)
            </label>
            <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-dashed border-[#363C48] text-xs text-[#B8BFC9] hover:border-[#D4AF37] cursor-pointer">
              <Upload className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <span className="truncate">
                {referenceFile ? referenceFile.name : 'Upload design photo (JPG/PNG)'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => setReferenceFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>
        )}
      </div>

      {formMode === 'BOOKING' && (
        <div className="space-y-3 p-4 rounded-xl bg-[#0B0C0E]/70 border border-[#262A32]">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            <MapPin className="w-3.5 h-3.5" />
            Delivery &amp; Installation Address
          </div>
          <div>
            <input
              type="text"
              required
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="House / Plot No., Street, Landmark *"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="City / District *"
              className="px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
            />
            <input
              type="text"
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              placeholder="PIN Code (e.g., 770001)"
              className="px-3.5 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] font-mono focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-medium text-[#B8BFC9] mb-1.5">
          Additional Requirements &amp; Finish Notes
        </label>
        <textarea
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Color finish, lock fitting, installation notes..."
          className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-sm text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C558] disabled:opacity-50 transition-colors cursor-pointer"
        >
          {formMode === 'BOOKING' ? (
            <CalendarCheck className="w-4 h-4" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          {submitting
            ? 'Submitting...'
            : formMode === 'BOOKING'
            ? 'Confirm Fabrication Booking'
            : 'Submit Quote Request'}
        </button>

        <div className="flex items-center gap-3 text-xs text-[#868F9B]">
          <span>Or WhatsApp directly:</span>
          <a
            href={buildWhatsAppUrl(
              settings.phone1,
              `Hello RAZA FABRICATION, I want a quote for ${requiredProduct || 'custom fabrication'}.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#D4AF37] hover:underline font-mono"
          >
            {settings.phone1}
          </a>
        </div>
      </div>
    </form>
  );
}
