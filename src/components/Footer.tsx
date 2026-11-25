import { Link } from 'react-router-dom';
import { Phone, MapPin, MessageCircle, ExternalLink } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export function Footer() {
  const { settings, buildWhatsAppUrl, buildGoogleMapsUrl } = useApp();

  return (
    <footer className="bg-[#08090B] border-t border-[#262A32] text-[#B8BFC9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Column 1: Business Identity */}
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <img
              src="/assets/raza-fabrication-emblem.png"
              alt="RAZA FABRICATION Emblem"
              referrerPolicy="no-referrer"
              className="w-11 h-11 object-contain shrink-0"
            />
            <h2 className="font-display text-xl font-bold text-[#F4F5F7]">
              {settings.businessName}
            </h2>
          </div>
          <p className="text-sm text-[#868F9B] leading-relaxed">
            Steel and iron fabrication workshop crafting custom gates, window grills,
            balcony railings, and decorative steel swings.
          </p>
          <div className="flex items-start gap-2.5 text-sm text-[#B8BFC9]">
            <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" />
            <span>{settings.address}</span>
          </div>
          <a
            href={buildGoogleMapsUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37] hover:text-[#E5C558] transition-colors"
          >
            View on Google Maps
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Column 2: Collections & Links */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[#F4F5F7]">Collections</h3>
          <ul className="space-y-2 text-sm text-[#868F9B]">
            <li>
              <Link to="/services/group/steel" className="hover:text-[#F4F5F7] transition-colors">
                Steel Collection
              </Link>
            </li>
            <li>
              <Link to="/services/group/iron" className="hover:text-[#F4F5F7] transition-colors">
                Iron Collection
              </Link>
            </li>
            <li>
              <Link
                to="/services/group/additional"
                className="hover:text-[#F4F5F7] transition-colors"
              >
                Additional Fabrication Work
              </Link>
            </li>
            <li>
              <Link to="/projects" className="hover:text-[#F4F5F7] transition-colors">
                Our Projects
              </Link>
            </li>
            <li>
              <Link to="/gallery" className="hover:text-[#F4F5F7] transition-colors">
                Photo Gallery
              </Link>
            </li>
            <li>
              <Link to="/videos" className="hover:text-[#F4F5F7] transition-colors">
                Our Workshop Videos
              </Link>
            </li>
            <li>
              <Link to="/materials" className="hover:text-[#F4F5F7] transition-colors">
                Materials &amp; Finishes
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Customer Actions */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[#F4F5F7]">Customer Services</h3>
          <ul className="space-y-2 text-sm text-[#868F9B]">
            <li>
              <Link to="/quote" className="hover:text-[#F4F5F7] transition-colors">
                Request Custom Quote
              </Link>
            </li>
            <li>
              <Link to="/cart" className="hover:text-[#F4F5F7] transition-colors">
                Shopping Cart &amp; Checkout
              </Link>
            </li>
            <li>
              <Link to="/account" className="hover:text-[#F4F5F7] transition-colors">
                Orders &amp; Tracking
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-[#F4F5F7] transition-colors">
                Customer Login / Register
              </Link>
            </li>
            <li>
              <Link to="/admin" className="hover:text-[#F4F5F7] transition-colors">
                Owner Admin Portal
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 4: Direct Contact & WhatsApp */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[#F4F5F7]">Direct Contact</h3>
          <div className="space-y-2.5 text-sm font-mono tabular-nums">
            <a
              href={`tel:${settings.phone1}`}
              className="flex items-center gap-2 text-[#F4F5F7] hover:text-[#D4AF37] transition-colors"
            >
              <Phone className="w-4 h-4 text-[#D4AF37]" />
              +91 {settings.phone1}
            </a>
            <a
              href={`tel:${settings.phone2}`}
              className="flex items-center gap-2 text-[#F4F5F7] hover:text-[#D4AF37] transition-colors"
            >
              <Phone className="w-4 h-4 text-[#D4AF37]" />
              +91 {settings.phone2}
            </a>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <a
              href={buildWhatsAppUrl(
                settings.phone1,
                'Hello RAZA FABRICATION, I would like to discuss a custom steel/iron fabrication project.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
              WhatsApp {settings.phone1}
            </a>
            <a
              href={buildWhatsAppUrl(
                settings.phone2,
                'Hello RAZA FABRICATION, I would like to discuss a custom steel/iron fabrication project.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
              WhatsApp {settings.phone2}
            </a>
          </div>

          {settings.openingHours && (
            <p className="text-xs text-[#868F9B] pt-2">
              Hours: {settings.openingHours}
            </p>
          )}

          {(settings.instagramUrl || settings.facebookUrl) && (
            <div className="flex items-center gap-3 pt-1 text-xs">
              {settings.instagramUrl && (
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#D4AF37] hover:underline"
                >
                  Instagram
                </a>
              )}
              {settings.facebookUrl && (
                <a
                  href={settings.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#D4AF37] hover:underline"
                >
                  Facebook
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="border-t border-[#1D2027] py-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#868F9B]">
          <span>
            © {new Date().getFullYear()} {settings.businessName}. All rights reserved.
          </span>
          <span>Rangadibba, Regent Market, Sundargarh, Odisha, India</span>
        </div>
      </div>
    </footer>
  );
}
