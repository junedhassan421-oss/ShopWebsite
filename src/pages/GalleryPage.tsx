import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ChevronLeft, ChevronRight, Calendar, Image as ImageIcon, ArrowRight } from 'lucide-react';
import { GALLERY_CATEGORIES, type GalleryImageItem } from '../types.ts';
import { SafeImage } from '../components/SafeImage.tsx';

function formatDate(iso: string): string {
  try {
    return new Date(iso.replace(' ', 'T') + (iso.includes('T') ? '' : 'Z')).toLocaleDateString(
      'en-IN',
      { day: '2-digit', month: 'short', year: 'numeric' }
    );
  } catch {
    return iso;
  }
}

export function GalleryPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [images, setImages] = useState<GalleryImageItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const PAGE_SIZE = 9;

  const fetchGallery = useCallback(async (category: string, targetPage: number, append: boolean) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    try {
      const params = new URLSearchParams({
        category,
        page: String(targetPage),
        limit: String(PAGE_SIZE),
      });
      const res = await fetch(`/api/gallery?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load gallery');
      const data = await res.json();
      setTotal(Number(data.total || 0));
      setImages((prev) => (append ? [...prev, ...(data.images || [])] : data.images || []));
    } catch {
      if (!append) setImages([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    setPage(1);
    setLightboxIndex(null);
    fetchGallery(selectedCategory, 1, false);
  }, [selectedCategory, fetchGallery]);

  useEffect(() => {
    if (lightboxIndex === null || images.length === 0) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((i) => (i === null ? 0 : (i + 1) % images.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((i) => (i === null ? 0 : (i - 1 + images.length) % images.length));
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, images.length]);

  function handleLoadMore() {
    const nextPage = page + 1;
    setPage(nextPage);
    fetchGallery(selectedCategory, nextPage, true);
  }

  const activeLightbox =
    lightboxIndex !== null && images[lightboxIndex] ? images[lightboxIndex] : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#262A32]">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            Workshop Photo Gallery
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7]">
            Actual Fabrication Gallery
          </h1>
          <p className="text-sm sm:text-base text-[#B8BFC9]">
            Browse real workshop builds and completed steel and iron fabrication work
            by category.
          </p>
        </div>

        <Link
          to="/videos"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#262A32] bg-[#121418] text-xs font-semibold text-[#D4AF37] hover:border-[#D4AF37]/60 whitespace-nowrap self-start lg:self-auto"
        >
          Watch Workshop Videos
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Category Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCategory('ALL')}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
            selectedCategory === 'ALL'
              ? 'bg-[#D4AF37] text-[#0B0C0E] border-[#D4AF37] font-semibold'
              : 'bg-[#121418] text-[#B8BFC9] border-[#262A32] hover:text-[#F4F5F7]'
          }`}
        >
          All Categories
        </button>
        {GALLERY_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
              selectedCategory === cat
                ? 'bg-[#D4AF37] text-[#0B0C0E] border-[#D4AF37] font-semibold'
                : 'bg-[#121418] text-[#B8BFC9] border-[#262A32] hover:text-[#F4F5F7]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Gallery Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="aspect-[4/3] rounded-xl bg-[#121418] border border-[#262A32] animate-pulse"
            />
          ))}
        </div>
      ) : images.length === 0 ? (
        <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-10 text-center space-y-3">
          <ImageIcon className="w-9 h-9 text-[#D4AF37]/70 mx-auto" />
          <h2 className="text-lg font-semibold text-[#F4F5F7]">
            No photos uploaded in {selectedCategory === 'ALL' ? 'the gallery' : selectedCategory} yet
          </h2>
          <p className="text-sm text-[#868F9B] max-w-md mx-auto">
            Only authentic workshop photographs uploaded by the RAZA FABRICATION owner
            are published here.
          </p>
          {selectedCategory !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className="px-4 py-2 rounded-lg border border-[#262A32] text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37] cursor-pointer"
            >
              View All Photos
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {images.map((item, idx) => (
              <article
                key={item.id}
                className="group bg-[#121418] border border-[#262A32] rounded-xl overflow-hidden flex flex-col hover:border-[#D4AF37]/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-[#0B0C0E] cursor-pointer text-left"
                >
                  <SafeImage
                    src={item.mediaUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </button>

                <div className="p-5 flex-1 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#868F9B]">
                    <span className="text-[#D4AF37] font-medium truncate">
                      {item.category}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                      <Calendar className="w-3 h-3" />
                      {formatDate(item.createdAt)}
                    </span>
                  </div>

                  <h2 className="text-base font-semibold text-[#F4F5F7] leading-snug">
                    {item.title}
                  </h2>

                  {item.description && (
                    <p className="text-xs sm:text-sm text-[#868F9B] leading-relaxed line-clamp-2">
                      {item.description}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>

          {images.length < total && (
            <div className="flex flex-col items-center gap-2 pt-4">
              <p className="text-xs text-[#868F9B] font-mono tabular-nums">
                Showing {images.length} of {total} photos
              </p>
              <button
                type="button"
                disabled={loadingMore}
                onClick={handleLoadMore}
                className="px-6 py-2.5 rounded-lg bg-[#121418] border border-[#D4AF37]/60 text-xs font-semibold text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B0C0E] transition-colors cursor-pointer disabled:opacity-50"
              >
                {loadingMore ? 'Loading...' : 'Load More Photos'}
              </button>
            </div>
          )}
        </>
      )}

      {/* Full-Screen Lightbox */}
      {activeLightbox && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-5xl w-full bg-[#121418] border border-[#262A32] rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close lightbox"
              className="absolute top-3 right-3 z-10 p-2 rounded-lg bg-[#0B0C0E]/85 text-[#F4F5F7] hover:text-[#D4AF37] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative bg-[#08090B]">
              <SafeImage
                src={activeLightbox.mediaUrl}
                alt={activeLightbox.title}
                className="w-full max-h-[72vh] object-contain mx-auto"
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() =>
                      setLightboxIndex((i) =>
                        i === null ? 0 : (i - 1 + images.length) % images.length
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-[#0B0C0E]/80 border border-[#262A32] text-[#F4F5F7] hover:border-[#D4AF37] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() =>
                      setLightboxIndex((i) =>
                        i === null ? 0 : (i + 1) % images.length
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-[#0B0C0E]/80 border border-[#262A32] text-[#F4F5F7] hover:border-[#D4AF37] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-5 border-t border-[#262A32] space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#D4AF37] font-medium">
                  {activeLightbox.category}
                </span>
                <span className="text-[#868F9B] font-mono tabular-nums">
                  Uploaded {formatDate(activeLightbox.createdAt)} · {lightboxIndex + 1} /{' '}
                  {images.length}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-[#F4F5F7]">
                {activeLightbox.title}
              </h3>
              {activeLightbox.description && (
                <p className="text-sm text-[#B8BFC9] leading-relaxed">
                  {activeLightbox.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
