import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  Menu,
  X,
  Phone,
  ShoppingBag,
  User,
  MessageCircle,
  Shield,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export function Navbar() {
  const { settings, categories, user, cartCount, buildWhatsAppUrl } = useApp();
  const [servicesOpen, setServicesOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  useEffect(() => {
    setServicesOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setServicesOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const steelCats = categories.filter((c) => c.collectionGroup === 'STEEL');
  const ironCats = categories.filter((c) => c.collectionGroup === 'IRON');
  const addCats = categories.filter((c) => c.collectionGroup === 'ADDITIONAL');

  const isActive = (path: string) =>
    location.pathname === path
      ? 'text-[#D4AF37]'
      : 'text-[#B8BFC9] hover:text-[#F4F5F7]';

  return (
    <header className="sticky top-0 z-40 bg-[#0B0C0E]/95 backdrop-blur-md border-b border-[#262A32]">
      {/* Slim contact strip on desktop only (mobile has quick call inside drawer to keep sticky height compact) */}
      <div className="hidden lg:block border-b border-[#1D2027] bg-[#08090B]">
        <div className="max-w-7xl mx-auto px-6 h-8 flex items-center justify-between text-xs text-[#868F9B]">
          <span>
            Rangadibba, Regent Market, Sundargarh, Odisha
          </span>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <a
              href={`tel:${settings.phone1}`}
              className="inline-flex items-center gap-1.5 text-[#B8BFC9] hover:text-[#D4AF37] transition-colors whitespace-nowrap"
            >
              <Phone className="w-3 h-3 text-[#D4AF37]" />
              {settings.phone1}
            </a>
            <span aria-hidden="true">/</span>
            <a
              href={`tel:${settings.phone2}`}
              className="inline-flex items-center gap-1.5 text-[#B8BFC9] hover:text-[#D4AF37] transition-colors whitespace-nowrap"
            >
              <Phone className="w-3 h-3 text-[#D4AF37]" />
              {settings.phone2}
            </a>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-wide text-[#F4F5F7] whitespace-nowrap shrink-0"
        >
          <img
            src="/assets/raza-fabrication-emblem.png"
            alt="RAZA FABRICATION RF Emblem"
            referrerPolicy="no-referrer"
            className="w-9 h-9 object-contain shrink-0"
          />
          <span>
            RAZA <span className="text-[#D4AF37]">FABRICATION</span>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-[13px] xl:text-sm font-medium">
          <Link to="/" className={`${isActive('/')} transition-colors whitespace-nowrap shrink-0`}>
            Home
          </Link>
          <Link
            to="/about"
            className={`${isActive('/about')} transition-colors whitespace-nowrap shrink-0`}
          >
            About Us
          </Link>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setServicesOpen((prev) => !prev)}
              aria-expanded={servicesOpen}
              className={`inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                location.pathname.startsWith('/services')
                  ? 'text-[#D4AF37]'
                  : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
              }`}
            >
              Services
              <ChevronDown
                className={`w-4 h-4 transition-transform duration-150 ${
                  servicesOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {servicesOpen && (
              <div className="absolute left-0 mt-3 w-[560px] bg-[#121418] border border-[#262A32] rounded-xl shadow-2xl p-5 grid grid-cols-3 gap-5 z-50">
                <div>
                  <Link
                    to="/services/group/steel"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#D4AF37] mb-2.5 hover:underline"
                  >
                    Steel Collection
                  </Link>
                  <ul className="space-y-2 text-xs text-[#B8BFC9]">
                    {steelCats.map((c) => (
                      <li key={c.slug}>
                        <Link
                          to={`/services/${c.slug}`}
                          className="hover:text-[#F4F5F7] transition-colors block py-0.5"
                        >
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <Link
                    to="/services/group/iron"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#D4AF37] mb-2.5 hover:underline"
                  >
                    Iron Collection
                  </Link>
                  <ul className="space-y-2 text-xs text-[#B8BFC9]">
                    {ironCats.map((c) => (
                      <li key={c.slug}>
                        <Link
                          to={`/services/${c.slug}`}
                          className="hover:text-[#F4F5F7] transition-colors block py-0.5"
                        >
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <Link
                    to="/services/group/additional"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#D4AF37] mb-2.5 hover:underline"
                  >
                    Additional Work
                  </Link>
                  <ul className="space-y-2 text-xs text-[#B8BFC9]">
                    {addCats.map((c) => (
                      <li key={c.slug}>
                        <Link
                          to={`/services/${c.slug}`}
                          className="hover:text-[#F4F5F7] transition-colors block py-0.5"
                        >
                          {c.name}
                        </Link>
                      </li>
                    ))}
                    <li className="pt-2 border-t border-[#262A32]">
                      <Link
                        to="/services"
                        className="text-[#F4F5F7] font-medium hover:text-[#D4AF37] transition-colors"
                      >
                        Browse All Designs →
                      </Link>
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </div>

          <Link
            to="/projects"
            className={`${isActive('/projects')} transition-colors whitespace-nowrap shrink-0`}
          >
            Our Projects
          </Link>
          <Link
            to="/gallery"
            className={`${isActive('/gallery')} transition-colors whitespace-nowrap shrink-0`}
          >
            Gallery
          </Link>
          <Link
            to="/videos"
            className={`${isActive('/videos')} transition-colors whitespace-nowrap shrink-0`}
          >
            Videos
          </Link>
          <Link
            to="/materials"
            className={`${isActive('/materials')} transition-colors whitespace-nowrap shrink-0`}
          >
            Materials
          </Link>
          <Link
            to="/contact"
            className={`${isActive('/contact')} transition-colors whitespace-nowrap shrink-0`}
          >
            Contact
          </Link>
        </nav>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to="/cart"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#262A32] bg-[#121418] text-[#B8BFC9] hover:text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors shrink-0"
            aria-label="Shopping Cart"
          >
            <ShoppingBag className="w-4 h-4" />
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D4AF37] text-[#0B0C0E] text-[10px] font-bold flex items-center justify-center font-mono tabular-nums">
                {cartCount}
              </span>
            )}
          </Link>

          {user ? (
            <Link
              to={user.role === 'ADMIN' ? '/admin' : '/account'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors whitespace-nowrap shrink-0"
            >
              {user.role === 'ADMIN' ? (
                <Shield className="w-3.5 h-3.5 text-[#D4AF37]" />
              ) : (
                <User className="w-3.5 h-3.5 text-[#D4AF37]" />
              )}
              <span className="max-w-[110px] truncate">{user.name}</span>
            </Link>
          ) : (
            <Link
              to="/login"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#B8BFC9] hover:text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-3.5 h-3.5" />
              Login
            </Link>
          )}

          <Link
            to="/quote"
            className="hidden sm:inline-flex items-center px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] transition-colors whitespace-nowrap shrink-0"
          >
            Get a Quote
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((p) => !p)}
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#262A32] bg-[#121418] text-[#F4F5F7]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#262A32] bg-[#0E1014] px-4 py-5 space-y-4 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-2 text-sm font-medium">
            <Link to="/" className="px-3 py-2.5 rounded-lg bg-[#121418] text-[#F4F5F7]">
              Home
            </Link>
            <Link to="/about" className="px-3 py-2.5 rounded-lg bg-[#121418] text-[#F4F5F7]">
              About Us
            </Link>
            <Link to="/services" className="px-3 py-2.5 rounded-lg bg-[#121418] text-[#F4F5F7]">
              All Services
            </Link>
            <Link to="/projects" className="px-3 py-2.5 rounded-lg bg-[#121418] text-[#F4F5F7]">
              Our Projects
            </Link>
            <Link to="/gallery" className="px-3 py-2.5 rounded-lg bg-[#121418] text-[#F4F5F7]">
              Gallery
            </Link>
            <Link to="/videos" className="px-3 py-2.5 rounded-lg bg-[#121418] text-[#F4F5F7]">
              Videos
            </Link>
            <Link to="/materials" className="px-3 py-2.5 rounded-lg bg-[#121418] text-[#F4F5F7]">
              Materials
            </Link>
            <Link to="/contact" className="px-3 py-2.5 rounded-lg bg-[#121418] text-[#F4F5F7]">
              Contact
            </Link>
            <Link
              to={user ? (user.role === 'ADMIN' ? '/admin' : '/account') : '/login'}
              className="px-3 py-2.5 rounded-lg bg-[#121418] text-[#F4F5F7]"
            >
              {user ? 'My Account' : 'Register / Login'}
            </Link>
          </div>

          <div className="pt-3 border-t border-[#262A32] space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
              Product Collections
            </p>
            <div className="grid grid-cols-1 gap-1.5 text-sm text-[#B8BFC9]">
              <Link to="/services/group/steel" className="py-1.5 hover:text-[#F4F5F7]">
                Steel Collection
              </Link>
              <Link to="/services/group/iron" className="py-1.5 hover:text-[#F4F5F7]">
                Iron Collection
              </Link>
              <Link to="/services/group/additional" className="py-1.5 hover:text-[#F4F5F7]">
                Additional Fabrication Work
              </Link>
            </div>
          </div>

          <div className="pt-3 border-t border-[#262A32] space-y-2.5">
            <Link
              to="/quote"
              className="block w-full text-center py-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold"
            >
              Get a Quote
            </Link>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <a
                href={`tel:${settings.phone1}`}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg border border-[#262A32] bg-[#121418] text-[#F4F5F7]"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                {settings.phone1}
              </a>
              <a
                href={`tel:${settings.phone2}`}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg border border-[#262A32] bg-[#121418] text-[#F4F5F7]"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                {settings.phone2}
              </a>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <a
                href={buildWhatsAppUrl(
                  settings.phone1,
                  'Hello RAZA FABRICATION, I would like to enquire about fabrication work.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg border border-[#262A32] bg-[#121418] text-[#B8BFC9]"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
                WhatsApp 1
              </a>
              <a
                href={buildWhatsAppUrl(
                  settings.phone2,
                  'Hello RAZA FABRICATION, I would like to enquire about fabrication work.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg border border-[#262A32] bg-[#121418] text-[#B8BFC9]"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
                WhatsApp 2
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
