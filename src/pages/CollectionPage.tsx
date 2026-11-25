import { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { LayoutGrid, GalleryHorizontalEnd, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ProductCard } from '../components/ProductCard.tsx';

export function CollectionPage() {
  const { slug, group } = useParams<{ slug?: string; group?: string }>();
  const { products, categories, settings } = useApp();

  const [viewMode, setViewMode] = useState<'grid' | 'carousel'>('grid');
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedMaterial, setSelectedMaterial] = useState('ALL');
  const [selectedDesign, setSelectedDesign] = useState('ALL');
  const [priceFilter, setPriceFilter] = useState<'ALL' | 'FIXED' | 'QUOTE'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  const activeCategory = slug
    ? categories.find((c) => c.slug === slug)
    : undefined;

  const groupUpper = group ? group.toUpperCase() : undefined;

  const baseProducts = useMemo(() => {
    return products.filter((p) => {
      if (slug && p.categorySlug !== slug) return false;
      if (groupUpper && p.collectionGroup !== groupUpper) return false;
      return true;
    });
  }, [products, slug, groupUpper]);

  const productTypes = useMemo(
    () => ['ALL', ...Array.from(new Set(baseProducts.map((p) => p.productType)))],
    [baseProducts]
  );
  const materials = useMemo(
    () => ['ALL', ...Array.from(new Set(baseProducts.map((p) => p.material)))],
    [baseProducts]
  );
  const designs = useMemo(
    () => ['ALL', ...Array.from(new Set(baseProducts.map((p) => p.designStyle)))],
    [baseProducts]
  );

  const filteredProducts = useMemo(() => {
    return baseProducts.filter((p) => {
      if (selectedType !== 'ALL' && p.productType !== selectedType) return false;
      if (selectedMaterial !== 'ALL' && p.material !== selectedMaterial) return false;
      if (selectedDesign !== 'ALL' && p.designStyle !== selectedDesign) return false;
      if (priceFilter === 'FIXED' && p.pricingType !== 'FIXED') return false;
      if (priceFilter === 'QUOTE' && p.pricingType !== 'QUOTE') return false;
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        if (
          !p.name.toLowerCase().includes(q) &&
          !p.material.toLowerCase().includes(q) &&
          !p.description.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [baseProducts, selectedType, selectedMaterial, selectedDesign, priceFilter, searchTerm]);

  const pageTitle = activeCategory
    ? activeCategory.name
    : groupUpper === 'STEEL'
    ? 'Steel Collection'
    : groupUpper === 'IRON'
    ? 'Iron Collection'
    : groupUpper === 'ADDITIONAL'
    ? 'Additional Fabrication Work'
    : 'All Fabrication Designs';

  const pageDescription = activeCategory
    ? activeCategory.description
    : groupUpper === 'STEEL'
    ? 'Custom stainless steel and structural steel swings, main gates, and balcony railings.'
    : groupUpper === 'IRON'
    ? 'Heavy-duty mild steel and forged wrought iron gates, window security grills, and structural frames.'
    : groupUpper === 'ADDITIONAL'
    ? settings.additionalServicesSummary
    : 'Browse our complete Steel, Iron, and custom fabrication design catalogue.';

  const safeIndex =
    filteredProducts.length > 0 ? Math.min(carouselIndex, filteredProducts.length - 1) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      {/* Header & Group Quick Links */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#262A32]">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-[#868F9B]">
            <Link to="/" className="hover:text-[#F4F5F7]">
              Home
            </Link>
            <span>/</span>
            <Link to="/services" className="hover:text-[#F4F5F7]">
              Services
            </Link>
            {(slug || group) && (
              <>
                <span>/</span>
                <span className="text-[#D4AF37]">{pageTitle}</span>
              </>
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7]">
            {pageTitle}
          </h1>
          <p className="text-sm sm:text-base text-[#B8BFC9]">{pageDescription}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/services"
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
              !slug && !group
                ? 'bg-[#D4AF37] text-[#0B0C0E] border-[#D4AF37] font-semibold'
                : 'bg-[#121418] text-[#B8BFC9] border-[#262A32] hover:text-[#F4F5F7]'
            }`}
          >
            All
          </Link>
          <Link
            to="/services/group/steel"
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
              groupUpper === 'STEEL'
                ? 'bg-[#D4AF37] text-[#0B0C0E] border-[#D4AF37] font-semibold'
                : 'bg-[#121418] text-[#B8BFC9] border-[#262A32] hover:text-[#F4F5F7]'
            }`}
          >
            Steel Collection
          </Link>
          <Link
            to="/services/group/iron"
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
              groupUpper === 'IRON'
                ? 'bg-[#D4AF37] text-[#0B0C0E] border-[#D4AF37] font-semibold'
                : 'bg-[#121418] text-[#B8BFC9] border-[#262A32] hover:text-[#F4F5F7]'
            }`}
          >
            Iron Collection
          </Link>
          <Link
            to="/services/group/additional"
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
              groupUpper === 'ADDITIONAL'
                ? 'bg-[#D4AF37] text-[#0B0C0E] border-[#D4AF37] font-semibold'
                : 'bg-[#121418] text-[#B8BFC9] border-[#262A32] hover:text-[#F4F5F7]'
            }`}
          >
            Additional Work
          </Link>
        </div>
      </div>

      {/* Filters + Grid/Carousel Switcher */}
      <div className="bg-[#121418] border border-[#262A32] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#868F9B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search designs..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            aria-label="Filter by product type"
            className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
          >
            {productTypes.map((t) => (
              <option key={t} value={t}>
                {t === 'ALL' ? 'Type: All' : t}
              </option>
            ))}
          </select>

          <select
            value={selectedMaterial}
            onChange={(e) => setSelectedMaterial(e.target.value)}
            aria-label="Filter by material"
            className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
          >
            {materials.map((m) => (
              <option key={m} value={m}>
                {m === 'ALL' ? 'Material: All' : m}
              </option>
            ))}
          </select>

          <select
            value={selectedDesign}
            onChange={(e) => setSelectedDesign(e.target.value)}
            aria-label="Filter by design style"
            className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
          >
            {designs.map((d) => (
              <option key={d} value={d}>
                {d === 'ALL' ? 'Design: All' : d}
              </option>
            ))}
          </select>

          <select
            value={priceFilter}
            onChange={(e) => setPriceFilter(e.target.value as 'ALL' | 'FIXED' | 'QUOTE')}
            aria-label="Filter by pricing type"
            className="px-3 py-2 rounded-lg bg-[#0B0C0E] border border-[#262A32] text-xs text-[#F4F5F7] focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="ALL">Pricing: All</option>
            <option value="FIXED">Fixed Price Only</option>
            <option value="QUOTE">Custom Quote Only</option>
          </select>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#1D2027]">
          <p className="text-xs text-[#868F9B] font-mono tabular-nums">
            Showing {filteredProducts.length} design{filteredProducts.length === 1 ? '' : 's'}
          </p>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0C0E] border border-[#262A32]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                  : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('carousel')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                viewMode === 'carousel'
                  ? 'bg-[#D4AF37] text-[#0B0C0E] font-semibold'
                  : 'text-[#B8BFC9] hover:text-[#F4F5F7]'
              }`}
            >
              <GalleryHorizontalEnd className="w-3.5 h-3.5" />
              Carousel
            </button>
          </div>
        </div>
      </div>

      {/* Product Display */}
      {filteredProducts.length === 0 ? (
        <div className="bg-[#121418] border border-[#262A32] rounded-xl p-10 text-center space-y-4">
          <h2 className="text-lg font-semibold text-[#F4F5F7]">
            No matching designs in this filter
          </h2>
          <p className="text-sm text-[#868F9B] max-w-lg mx-auto">
            Need a custom steel or iron design not listed yet? Submit your dimensions and a
            reference photo for a direct workshop quote.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedType('ALL');
                setSelectedMaterial('ALL');
                setSelectedDesign('ALL');
                setPriceFilter('ALL');
                setSearchTerm('');
              }}
              className="px-4 py-2 rounded-lg border border-[#262A32] text-xs font-medium text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
            >
              Reset Filters
            </button>
            <Link
              to="/quote"
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold"
            >
              Request Custom Quote
            </Link>
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="max-w-xl mx-auto">
            <ProductCard product={filteredProducts[safeIndex]} />
          </div>
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() =>
                setCarouselIndex((i) =>
                  i <= 0 ? filteredProducts.length - 1 : i - 1
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            <span className="text-xs font-mono tabular-nums text-[#868F9B]">
              {safeIndex + 1} / {filteredProducts.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setCarouselIndex((i) =>
                  i >= filteredProducts.length - 1 ? 0 : i + 1
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 cursor-pointer"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
