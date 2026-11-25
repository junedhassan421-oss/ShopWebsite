import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  MapPin,
  Phone,
  MessageCircle,
  ExternalLink,
  ShieldCheck,
  Wrench,
  Ruler,
  Layers,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { CustomQuoteForm } from '../components/CustomQuoteForm.tsx';

export function HomePage() {
  const {
    settings,
    categories,
    products,
    projects,
    buildWhatsAppUrl,
    buildGoogleMapsUrl,
  } = useApp();

  const [activeCollectionTab, setActiveCollectionTab] = useState<'ALL' | 'STEEL' | 'IRON' | 'ADDITIONAL'>('ALL');
  const [galleryFilter, setGalleryFilter] = useState<'ALL' | 'STEEL' | 'IRON'>('ALL');

  const featuredProducts = products.filter((p) => p.isFeatured);
  const steelProducts = products.filter((p) => p.collectionGroup === 'STEEL');
  const ironProducts = products.filter((p) => p.collectionGroup === 'IRON');
  const additionalProducts = products.filter((p) => p.collectionGroup === 'ADDITIONAL');

  const collectionItems =
    activeCollectionTab === 'STEEL'
      ? steelProducts
      : activeCollectionTab === 'IRON'
      ? ironProducts
      : activeCollectionTab === 'ADDITIONAL'
      ? additionalProducts
      : featuredProducts.length > 0
      ? featuredProducts
      : products;

  const galleryItems = products.filter((p) =>
    galleryFilter === 'ALL' ? true : p.collectionGroup === galleryFilter
  );

  return (
    <div className="bg-[#0B0C0E]">
      {/* SECTION 1: HERO */}
      <section className="relative border-b border-[#262A32] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="flex items-center gap-2 text-xs text-[#B8BFC9]">
              <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Rangadibba, Regent Market, Sundargarh, Odisha</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold text-[#F4F5F7] leading-[1.08] tracking-tight">
              Custom Steel &amp; Iron Fabrication Crafted to Last
            </h1>

            <p className="text-base sm:text-lg text-[#B8BFC9] leading-relaxed max-w-xl">
              RAZA FABRICATION specializes in heavy-gauge steel swings, custom main
              entrance gates, balcony railings, and hand-forged wrought iron grills built
              for homes and commercial properties across Sundargarh.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/services"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C558] transition-colors whitespace-nowrap"
              >
                Explore Designs
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg border border-[#323742] bg-[#121418] text-[#F4F5F7] text-sm font-semibold hover:border-[#D4AF37]/60 transition-colors whitespace-nowrap"
              >
                Contact Us
              </Link>
            </div>

            <div className="pt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#868F9B] font-mono tabular-nums">
              <a
                href={`tel:${settings.phone1}`}
                className="inline-flex items-center gap-1.5 text-[#B8BFC9] hover:text-[#D4AF37] transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                {settings.phone1}
              </a>
              <a
                href={`tel:${settings.phone2}`}
                className="inline-flex items-center gap-1.5 text-[#B8BFC9] hover:text-[#D4AF37] transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4AF37]" />
                {settings.phone2}
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[300px] sm:min-h-[380px] rounded-2xl overflow-hidden border border-[#262A32] bg-[#121418]">
              <SafeImage
                src="/src/assets/images/hero_fabrication_workshop_1795503688531.jpg"
                alt="RAZA FABRICATION Steel and Iron Workshop"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/85 via-[#0B0C0E]/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#D4AF37]">
                    Steel &amp; Iron Workshop
                  </p>
                  <p className="text-sm sm:text-base font-semibold text-[#F4F5F7]">
                    Gates · Window Grills · Railings · Decorative Swings
                  </p>
                </div>
                <Link
                  to="/quote"
                  className="px-3.5 py-2 rounded-lg bg-[#0B0C0E]/85 border border-[#D4AF37]/50 text-xs font-semibold text-[#F4F5F7] hover:bg-[#D4AF37] hover:text-[#0B0C0E] transition-colors whitespace-nowrap"
                >
                  Request Custom Quote
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column shop capability strip */}
        <div className="border-t border-[#1D2027] bg-[#0E1014]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#F4F5F7]">Steel &amp; Iron Focus</p>
                <p className="text-xs text-[#868F9B]">Heavy-gauge 202/304 steel &amp; wrought iron</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Ruler className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#F4F5F7]">Made to Measure</p>
                <p className="text-xs text-[#868F9B]">Custom site dimensions &amp; scroll designs</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Wrench className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#F4F5F7]">In-House Welding</p>
                <p className="text-xs text-[#868F9B]">Fabricated &amp; finished at Regent Market</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Layers className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#F4F5F7]">Direct Workshop Pricing</p>
                <p className="text-xs text-[#868F9B]">Transparent quotes &amp; ready-made orders</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: ABOUT RAZA FABRICATION (REAL OWNER & SHOP PHOTOGRAPHS) */}
      <section className="py-16 lg:py-20 border-b border-[#262A32]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 grid grid-cols-12 gap-4 items-stretch">
            <div className="col-span-7 rounded-xl overflow-hidden border border-[#262A32] bg-[#121418]">
              <SafeImage
                src="/assets/aistudio/IMG_0838.JPG_967681fd.jpeg"
                alt="Owner of RAZA FABRICATION"
                className="w-full h-[340px] sm:h-[400px] object-cover object-top"
              />
            </div>
            <div className="col-span-5 flex flex-col gap-4">
              <div className="flex-1 rounded-xl overflow-hidden border border-[#262A32] bg-[#121418]">
                <SafeImage
                  src="/assets/aistudio/IMG_0837.JPG_994df852.jpeg"
                  alt="Proprietor portrait — RAZA FABRICATION"
                  className="w-full h-[162px] sm:h-[192px] object-cover object-top"
                />
              </div>
              <div className="flex-1 rounded-xl overflow-hidden border border-[#262A32] bg-[#121418]">
                <SafeImage
                  src="/assets/aistudio/WhatsApp_Image_2026-11-24_at_12.15.16_f3ba0c8f.jpeg"
                  alt="RAZA FABRICATION Shop Entrance in Sundargarh"
                  className="w-full h-[162px] sm:h-[192px] object-cover"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
              About RAZA FABRICATION
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7]">
              Honest Craftsmanship in Steel &amp; Iron Work
            </h2>
            <p className="text-sm sm:text-base text-[#B8BFC9] leading-relaxed">
              Located at Rangadibba, Regent Market in Sundargarh, Odisha, RAZA FABRICATION
              builds durable steel and iron metalwork tailored directly to each customer’s
              home, courtyard, or commercial building.
            </p>
            <p className="text-sm sm:text-base text-[#868F9B] leading-relaxed">
              Every decorative canopy swing, main compound gate, staircase railing, and
              window security grill is cut, formed, welded, and finished with close
              attention to structural strength, weld cleanliness, and long-term rust
              protection. We work exclusively with steel and iron — we do not manufacture
              aluminium products.
            </p>

            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                to="/about"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#2F3540] text-sm font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors"
              >
                Meet the Workshop
                <ArrowRight className="w-4 h-4 text-[#D4AF37]" />
              </Link>
              <a
                href={buildWhatsAppUrl(
                  settings.phone1,
                  'Hello RAZA FABRICATION, I would like to visit your Rangadibba workshop or discuss a custom order.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#121418] border border-[#262A32] text-sm font-medium text-[#B8BFC9] hover:text-[#F4F5F7] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                Chat with Owner
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: SERVICES / FABRICATION CATEGORIES */}
      <section className="py-16 lg:py-20 border-b border-[#262A32] bg-[#0E1014]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                Fabrication Categories
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7] mt-1">
                Steel, Iron &amp; Custom Metalwork
              </h2>
            </div>
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4AF37] hover:text-[#E5C558]"
            >
              View Full Catalogue
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {categories.map((cat) => (
              <Link
                key={cat.slug}
                to={`/services/${cat.slug}`}
                className="group flex flex-col bg-[#121418] border border-[#262A32] rounded-xl overflow-hidden hover:border-[#D4AF37]/60 transition-colors"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#0B0C0E]">
                  <SafeImage
                    src={cat.imageUrl}
                    alt={cat.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#D4AF37] font-medium">
                      {cat.collectionGroup === 'STEEL'
                        ? 'Steel Collection'
                        : cat.collectionGroup === 'IRON'
                        ? 'Iron Collection'
                        : 'Configurable Work'}
                    </p>
                    <h3 className="text-lg font-semibold text-[#F4F5F7] mt-1 group-hover:text-[#D4AF37] transition-colors">
                      {cat.name}
                    </h3>
                    <p className="text-sm text-[#868F9B] mt-1.5 line-clamp-2">
                      {cat.description}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F4F5F7] pt-2">
                    Browse Designs
                    <ArrowRight className="w-3.5 h-3.5 text-[#D4AF37]" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* SECTIONS 4–7: FEATURED DESIGNS, STEEL, IRON & ADDITIONAL COLLECTIONS */}
      <section className="py-16 lg:py-20 border-b border-[#262A32]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                Product Catalogue
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7] mt-1">
                Featured Designs &amp; Collections
              </h2>
            </div>

            {/* Interactive Collection Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#121418] border border-[#262A32] rounded-lg">
              {(
                [
                  { id: 'ALL', label: 'Featured' },
                  { id: 'STEEL', label: 'Steel Collection' },
                  { id: 'IRON', label: 'Iron Collection' },
                  { id: 'ADDITIONAL', label: 'Additional Work' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveCollectionTab(tab.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    activeCollectionTab === tab.id
                      ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                      : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {collectionItems.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {collectionItems.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="bg-[#121418] border border-[#262A32] rounded-xl p-8 text-center space-y-3">
              <h3 className="text-lg font-semibold text-[#F4F5F7]">
                Configurable Additional Fabrication Services
              </h3>
              <p className="text-sm text-[#868F9B] max-w-xl mx-auto">
                {settings.additionalServicesSummary}
              </p>
              <Link
                to="/quote"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold"
              >
                Request Custom Work
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* SECTION 8: OUR PROJECTS (ACTUAL WORKSHOP & COMPLETED SWING WORK) */}
      <section className="py-16 lg:py-20 border-b border-[#262A32] bg-[#0E1014]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                Our Projects
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7] mt-1">
                Workshop Builds &amp; Completed Installations
              </h2>
            </div>
            <Link
              to="/projects"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#D4AF37] hover:text-[#E5C558]"
            >
              All Projects
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {projects.slice(0, 3).map((proj) => (
              <article
                key={proj.id}
                className="bg-[#121418] border border-[#262A32] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#0B0C0E]">
                  <SafeImage
                    src={proj.imageUrl}
                    alt={proj.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-2 flex-1">
                  <div className="flex items-center gap-2 text-xs text-[#868F9B]">
                    <span className="text-[#D4AF37] font-medium">{proj.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{proj.location}</span>
                  </div>
                  <h3 className="text-base font-semibold text-[#F4F5F7]">{proj.title}</h3>
                  <p className="text-sm text-[#868F9B] leading-relaxed">{proj.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 9 & 10: GALLERY & MATERIALS SUMMARY */}
      <section className="py-16 lg:py-20 border-b border-[#262A32]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                Product Gallery
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7] mt-1">
                Recent Fabrication Highlights
              </h2>
            </div>

            <div className="flex items-center gap-1.5 p-1 bg-[#121418] border border-[#262A32] rounded-lg">
              {(['ALL', 'STEEL', 'IRON'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setGalleryFilter(f)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                    galleryFilter === f
                      ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                      : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
                  }`}
                >
                  {f === 'ALL' ? 'All' : f === 'STEEL' ? 'Steel' : 'Iron'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {galleryItems.slice(0, 4).map((item) => (
              <Link
                key={item.id}
                to={`/product/${item.slug}`}
                className="group relative aspect-square rounded-xl overflow-hidden border border-[#262A32] bg-[#121418]"
              >
                <SafeImage
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C0E]/85 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 right-3">
                  <p className="text-xs font-medium text-[#F4F5F7] line-clamp-1">
                    {item.name}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          {/* Materials & Finishes Strip */}
          <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                Materials &amp; Finishes
              </p>
              <h3 className="font-display text-2xl font-bold text-[#F4F5F7]">
                Built Strictly in Steel &amp; Iron
              </h3>
              <p className="text-sm text-[#868F9B]">
                Select the structural grade, bar thickness, and protective finish tailored
                to indoor or outdoor exposure.
              </p>
              <Link
                to="/materials"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37] pt-1 hover:underline"
              >
                Explore Material Specifications
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#262A32] space-y-1.5">
                <p className="text-sm font-semibold text-[#F4F5F7]">Stainless Steel</p>
                <p className="text-xs text-[#868F9B]">
                  202 &amp; 304 grade pipes and sheets in mirror polish or satin brushed finish.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#262A32] space-y-1.5">
                <p className="text-sm font-semibold text-[#F4F5F7]">Mild Steel &amp; Iron</p>
                <p className="text-xs text-[#868F9B]">
                  Solid square bars, structural tubes, and hand-forged wrought iron scrollwork.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#0B0C0E] border border-[#262A32] space-y-1.5">
                <p className="text-sm font-semibold text-[#F4F5F7]">Protective Coatings</p>
                <p className="text-xs text-[#868F9B]">
                  Red-oxide / zinc primer, matte black enamel, white weather coat, and gold accents.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 15: CONTACT, REAL SHOP PHOTO & DIRECT ENQUIRY */}
      <section className="py-16 lg:py-20 bg-[#0E1014]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
                Visit Our Workshop
              </p>
              <h2 className="font-display text-3xl font-bold text-[#F4F5F7] mt-1">
                {settings.businessName}
              </h2>
              <p className="text-sm text-[#B8BFC9] mt-2">{settings.address}</p>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#262A32] bg-[#121418]">
              <SafeImage
                src="/assets/aistudio/WhatsApp_Image_2026-11-24_at_12.15.16_f3ba0c8f.jpeg"
                alt="RAZA FABRICATION Shop Front in Rangadibba, Sundargarh"
                className="w-full h-56 object-cover"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono tabular-nums">
              <a
                href={`tel:${settings.phone1}`}
                className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#121418] border border-[#262A32] hover:border-[#D4AF37]/60 transition-colors"
              >
                <Phone className="w-4 h-4 text-[#D4AF37]" />
                <div>
                  <p className="text-[11px] font-sans text-[#868F9B]">Primary Number</p>
                  <p className="text-sm font-semibold text-[#F4F5F7]">{settings.phone1}</p>
                </div>
              </a>

              <a
                href={`tel:${settings.phone2}`}
                className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#121418] border border-[#262A32] hover:border-[#D4AF37]/60 transition-colors"
              >
                <Phone className="w-4 h-4 text-[#D4AF37]" />
                <div>
                  <p className="text-[11px] font-sans text-[#868F9B]">Secondary Number</p>
                  <p className="text-sm font-semibold text-[#F4F5F7]">{settings.phone2}</p>
                </div>
              </a>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={buildWhatsAppUrl(
                  settings.phone1,
                  'Hello RAZA FABRICATION, I would like to enquire about fabrication services.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp {settings.phone1}
              </a>
              <a
                href={buildWhatsAppUrl(
                  settings.phone2,
                  'Hello RAZA FABRICATION, I would like to enquire about fabrication services.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                WhatsApp {settings.phone2}
              </a>
              <a
                href={buildGoogleMapsUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#B8BFC9] hover:text-[#F4F5F7] transition-colors"
              >
                Open in Google Maps
                <ExternalLink className="w-3.5 h-3.5 text-[#D4AF37]" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <CustomQuoteForm
              enquiryType="CONTACT"
              title="Send a Workshop Enquiry"
              subtitle="Tell us what you need fabricated — gates, grills, railings, or custom steel swings — and we will respond with design and pricing guidance."
            />
          </div>
        </div>
      </section>
    </div>
  );
}
