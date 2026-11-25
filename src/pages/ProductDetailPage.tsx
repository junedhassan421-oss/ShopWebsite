import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ShoppingBag,
  MessageCircle,
  Phone,
  ArrowLeft,
  Check,
  Minus,
  Plus,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { CustomQuoteForm } from '../components/CustomQuoteForm.tsx';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { products, settings, addToCart, buildWhatsAppUrl } = useApp();

  const product = products.find((p) => p.slug === slug);
  const [activeImage, setActiveImage] = useState('');
  const [selectedOption, setSelectedOption] = useState('');
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (product) {
      setActiveImage(product.imageUrl);
      setSelectedOption(product.customizationOptions[0] || '');
      setQuantity(1);
    }
  }, [product]);

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#F4F5F7]">
          Design Not Found
        </h1>
        <p className="text-sm text-[#868F9B]">
          This product may have been updated or removed from the catalogue.
        </p>
        <Link
          to="/services"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Catalogue
        </Link>
      </div>
    );
  }

  const gallery =
    product.galleryUrls.length > 0 ? product.galleryUrls : [product.imageUrl];

  const waMessage = `Hello RAZA FABRICATION, I am interested in "${product.name}" (${product.material}${selectedOption ? `, option: ${selectedOption}` : ''}). Please share pricing and availability.`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-14">
      <div>
        <Link
          to="/services"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B8BFC9] hover:text-[#D4AF37] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Designs
        </Link>
      </div>

      {/* Contiguous Purchase / Quote Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Product Gallery */}
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[#262A32] bg-[#121418]">
            <SafeImage
              src={activeImage || product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover"
            />
          </div>

          {gallery.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={`${imgUrl}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(imgUrl)}
                  className={`w-24 h-20 rounded-lg overflow-hidden border shrink-0 cursor-pointer transition-colors ${
                    (activeImage || product.imageUrl) === imgUrl
                      ? 'border-[#D4AF37]'
                      : 'border-[#262A32] opacity-75 hover:opacity-100'
                  }`}
                >
                  <SafeImage
                    src={imgUrl}
                    alt={`${product.name} view ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Specifications, Pricing & Actions */}
        <div className="lg:col-span-5 bg-[#121418] border border-[#262A32] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[#868F9B]">
              <span className="text-[#D4AF37] font-medium">
                {product.collectionGroup === 'STEEL'
                  ? 'Steel Collection'
                  : product.collectionGroup === 'IRON'
                  ? 'Iron Collection'
                  : 'Custom Fabrication'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{product.productType}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F5F7]">
              {product.name}
            </h1>

            <div className="pt-1">
              {product.pricingType === 'FIXED' && product.priceInr ? (
                <p className="text-2xl font-bold text-[#F4F5F7] font-mono tabular-nums">
                  ₹{product.priceInr.toLocaleString('en-IN')}
                </p>
              ) : (
                <p className="text-lg font-semibold text-[#D4AF37]">
                  Contact for Price (Custom Quote)
                </p>
              )}
            </div>
          </div>

          <p className="text-sm text-[#B8BFC9] leading-relaxed">
            {product.description}
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#262A32] text-xs">
            <div>
              <span className="text-[#868F9B] block">Material</span>
              <span className="text-[#F4F5F7] font-medium mt-0.5 block">
                {product.material}
              </span>
            </div>
            <div>
              <span className="text-[#868F9B] block">Design Style</span>
              <span className="text-[#F4F5F7] font-medium mt-0.5 block">
                {product.designStyle}
              </span>
            </div>
          </div>

          {product.customizationOptions.length > 0 && (
            <div className="space-y-2.5 pt-2 border-t border-[#262A32]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#B8BFC9]">
                Customization Options
              </p>
              <div className="grid grid-cols-1 gap-2">
                {product.customizationOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setSelectedOption(opt)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-xs text-left cursor-pointer transition-colors ${
                      selectedOption === opt
                        ? 'bg-[#D4AF37]/10 border-[#D4AF37] text-[#F4F5F7]'
                        : 'bg-[#0B0C0E] border-[#262A32] text-[#B8BFC9] hover:border-[#3A404D]'
                    }`}
                  >
                    <span>{opt}</span>
                    {selectedOption === opt && (
                      <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-3 pt-2 border-t border-[#262A32]">
            {product.pricingType === 'FIXED' && product.priceInr ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center border border-[#262A32] rounded-lg bg-[#0B0C0E]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="p-2.5 text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-3 text-sm font-mono tabular-nums text-[#F4F5F7]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    className="p-2.5 text-[#B8BFC9] hover:text-[#F4F5F7] cursor-pointer"
                    aria-label="Increase quantity"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => addToCart(product, quantity, selectedOption)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C558] transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Add to Cart
                </button>
              </div>
            ) : (
              <a
                href="#quote-section"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-sm font-semibold hover:bg-[#E5C558] transition-colors"
              >
                Request Custom Fabrication Quote
              </a>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <a
                href={buildWhatsAppUrl(settings.phone1, waMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#262A32] bg-[#0B0C0E] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                WhatsApp {settings.phone1}
              </a>
              <a
                href={buildWhatsAppUrl(settings.phone2, waMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#262A32] bg-[#0B0C0E] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                WhatsApp {settings.phone2}
              </a>
            </div>

            <div className="flex items-center justify-between text-xs text-[#868F9B] pt-1 font-mono tabular-nums">
              <span>Call Workshop:</span>
              <div className="flex items-center gap-3">
                <a href={`tel:${settings.phone1}`} className="text-[#B8BFC9] hover:text-[#D4AF37] inline-flex items-center gap-1">
                  <Phone className="w-3 h-3 text-[#D4AF37]" />
                  {settings.phone1}
                </a>
                <a href={`tel:${settings.phone2}`} className="text-[#B8BFC9] hover:text-[#D4AF37] inline-flex items-center gap-1">
                  <Phone className="w-3 h-3 text-[#D4AF37]" />
                  {settings.phone2}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Inline Custom Quote Form for this product */}
      <div id="quote-section">
        <CustomQuoteForm
          defaultProductId={product.id}
          defaultProductName={product.name}
          defaultPriceInr={product.priceInr}
          enquiryType="QUOTE"
          title={`Enquire or Book ${product.name}`}
          subtitle="Specify your exact dimensions, preferred finish, or book fabrication directly with delivery details."
        />
      </div>
    </div>
  );
}
