import { Link } from 'react-router-dom';
import { Phone, MessageCircle, MapPin, ArrowRight, Download } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';

export function AboutPage() {
  const { settings, buildWhatsAppUrl } = useApp();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            About Us
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#F4F5F7]">
            RAZA FABRICATION — Sundargarh’s Steel &amp; Iron Workshop
          </h1>
          <p className="text-base text-[#B8BFC9] leading-relaxed">
            Situated at Rangadibba, Regent Market in District Sundargarh, Odisha, RAZA
            FABRICATION is an independent steel and iron fabrication workshop dedicated
            to durable residential and commercial metalwork.
          </p>
          <p className="text-sm sm:text-base text-[#868F9B] leading-relaxed">
            From ornate canopy steel garden swings and contemporary stainless steel main
            gates to heavy mild-steel compound gates, staircase railings, and solid iron
            window grills, every piece is fabricated to your exact site measurements and
            finish requirements. We focus exclusively on steel and iron fabrication and do
            not manufacture aluminium products.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to="/services"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] transition-colors"
            >
              Explore Our Catalogue
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/quote"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors"
            >
              Request Custom Quote
            </Link>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-4">
          <div className="rounded-2xl overflow-hidden border border-[#262A32] bg-[#121418]">
            <SafeImage
              src="/assets/aistudio/IMG_0838.JPG_967681fd.jpeg"
              alt="Shop Owner — RAZA FABRICATION"
              className="w-full h-[360px] object-cover object-top"
            />
          </div>
          <div className="rounded-2xl overflow-hidden border border-[#262A32] bg-[#121418]">
            <SafeImage
              src="/assets/aistudio/IMG_0837.JPG_994df852.jpeg"
              alt="RAZA FABRICATION Proprietor"
              className="w-full h-[360px] object-cover object-top"
            />
          </div>
        </div>
      </div>

      {/* Workshop Photograph & Values */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-[#121418] border border-[#262A32] rounded-2xl p-6 sm:p-10">
        <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#262A32] bg-[#0B0C0E]">
          <SafeImage
            src="/assets/aistudio/WhatsApp_Image_2026-11-24_at_12.15.16_f3ba0c8f.jpeg"
            alt="RAZA FABRICATION Workshop at Rangadibba, Sundargarh"
            className="w-full h-72 object-cover"
          />
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2 text-xs text-[#D4AF37] font-medium">
            <MapPin className="w-4 h-4" />
            <span>{settings.address}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F5F7]">
            Built at Our Sundargarh Workshop
          </h2>
          <p className="text-sm text-[#B8BFC9] leading-relaxed">
            Customers can visit our workshop directly at Rangadibba, Regent Market to
            inspect steel pipe gauges, bar thicknesses, scroll patterns, and protective
            primer finishes in person before fabrication begins.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 font-mono tabular-nums">
            <a
              href={`tel:${settings.phone1}`}
              className="flex items-center gap-2.5 p-3 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] hover:border-[#D4AF37]"
            >
              <Phone className="w-4 h-4 text-[#D4AF37]" />
              Call {settings.phone1}
            </a>
            <a
              href={buildWhatsAppUrl(
                settings.phone2,
                'Hello RAZA FABRICATION, I would like to discuss a fabrication project.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2.5 p-3 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] hover:border-[#D4AF37]"
            >
              <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
              WhatsApp {settings.phone2}
            </a>
          </div>
        </div>
      </div>

      {/* Official Brand Identity Preview & Transparent Logo Assets */}
      <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-6 sm:p-10 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
              Official Brand Identity
            </p>
            <h2 className="font-display text-2xl font-bold text-[#F4F5F7] mt-1">
              RAZA FABRICATION Logo &amp; Shield Emblem
            </h2>
            <p className="text-sm text-[#868F9B] mt-1">
              High-resolution transparent PNG assets formatted for signage, invoices,
              business cards, and social profiles.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href="/assets/raza-fabrication-logo.png"
              download="RAZA-FABRICATION-Logo-Transparent.png"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] transition-colors"
            >
              <Download className="w-4 h-4" />
              Download Full Logo (PNG)
            </a>
            <a
              href="/assets/raza-fabrication-emblem.png"
              download="RAZA-FABRICATION-RF-Emblem-Transparent.png"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#323742] bg-[#0B0C0E] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors"
            >
              <Download className="w-4 h-4" />
              Download Emblem Only (PNG)
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-xl border border-[#262A32] bg-[#0B0C0E] p-8 flex flex-col items-center justify-center gap-3">
            <img
              src="/assets/raza-fabrication-logo.png"
              alt="RAZA FABRICATION Logo on Dark Surface"
              referrerPolicy="no-referrer"
              className="max-h-56 w-auto object-contain"
            />
            <span className="text-xs text-[#868F9B]">Signage &amp; Dark Surface Preview</span>
          </div>
          <div className="rounded-xl border border-[#D4D8DF] bg-[#F8FAFC] p-8 flex flex-col items-center justify-center gap-3">
            <img
              src="/assets/raza-fabrication-logo.png"
              alt="RAZA FABRICATION Logo on Light Invoice Surface"
              referrerPolicy="no-referrer"
              className="max-h-56 w-auto object-contain"
            />
            <span className="text-xs text-[#4B5563]">Invoice &amp; Business Card Preview</span>
          </div>
        </div>
      </div>
    </div>
  );
}
