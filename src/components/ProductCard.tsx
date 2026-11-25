import { Link } from 'react-router-dom';
import { MessageCircle, ShoppingBag, ArrowUpRight } from 'lucide-react';
import type { Product } from '../types.ts';
import { useApp } from '../context/AppContext.tsx';
import { SafeImage } from './SafeImage.tsx';

export function ProductCard({ product }: { product: Product }) {
  const { settings, addToCart, buildWhatsAppUrl } = useApp();

  const waMessage = `Hello RAZA FABRICATION, I would like to enquire about: ${product.name} (${product.material}).`;

  return (
    <article className="group flex flex-col bg-[#121418] border border-[#262A32] rounded-xl overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#D4AF37]/50">
      <Link
        to={`/product/${product.slug}`}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#0E1014]"
      >
        <SafeImage
          src={product.imageUrl}
          alt={product.name}
          fallbackLabel={product.name}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </Link>

      <div className="flex flex-col flex-1 p-5 gap-3">
        <div className="flex items-center gap-2 text-xs text-[#868F9B]">
          <span className="text-[#D4AF37] font-medium">
            {product.collectionGroup === 'STEEL'
              ? 'Steel Collection'
              : product.collectionGroup === 'IRON'
              ? 'Iron Collection'
              : 'Custom Work'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{product.material}</span>
        </div>

        <Link to={`/product/${product.slug}`} className="block">
          <h3 className="text-base font-semibold text-[#F4F5F7] leading-snug group-hover:text-[#D4AF37] transition-colors line-clamp-2">
            {product.name}
          </h3>
        </Link>

        <div className="mt-auto pt-3 border-t border-[#262A32] flex items-center justify-between gap-2">
          <div>
            {product.pricingType === 'FIXED' && product.priceInr ? (
              <p className="text-base font-semibold text-[#F4F5F7] font-mono tabular-nums">
                ₹{product.priceInr.toLocaleString('en-IN')}
              </p>
            ) : (
              <p className="text-sm font-medium text-[#D4AF37]">Custom Quote</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {product.pricingType === 'FIXED' && product.priceInr && (
              <button
                type="button"
                onClick={() => addToCart(product, 1, product.customizationOptions[0] || '')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-label={`Add ${product.name} to cart`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Add
              </button>
            )}
            <a
              href={buildWhatsAppUrl(settings.phone1, waMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#2F3540] text-xs font-medium text-[#B8BFC9] hover:text-[#F4F5F7] hover:border-[#D4AF37]/60 transition-colors whitespace-nowrap shrink-0"
              aria-label={`Enquire on WhatsApp about ${product.name}`}
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#D4AF37]" />
              WhatsApp
            </a>
            <Link
              to={`/product/${product.slug}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1A1D24] text-xs font-medium text-[#F4F5F7] hover:bg-[#242832] transition-colors whitespace-nowrap shrink-0"
            >
              Details
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
