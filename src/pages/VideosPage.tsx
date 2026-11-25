import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, X, Film, Calendar, ArrowRight, VolumeX } from 'lucide-react';
import { VIDEO_CATEGORIES, type WorkshopVideoItem } from '../types.ts';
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

export function VideosPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [videos, setVideos] = useState<WorkshopVideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeVideo, setActiveVideo] = useState<WorkshopVideoItem | null>(null);
  const [hoveredVideoId, setHoveredVideoId] = useState<number | null>(null);
  const [canHover, setCanHover] = useState(false);

  const previewRefs = useRef<Map<number, HTMLVideoElement>>(new Map());

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const updateHoverSupport = () => setCanHover(mq.matches);
    updateHoverSupport();
    mq.addEventListener('change', updateHoverSupport);
    return () => mq.removeEventListener('change', updateHoverSupport);
  }, []);

  const fetchVideos = useCallback(async (category: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ category });
      const res = await fetch(`/api/videos?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load videos');
      const data = await res.json();
      setVideos(data.videos || []);
    } catch {
      setVideos([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setHoveredVideoId(null);
    fetchVideos(selectedCategory);
  }, [selectedCategory, fetchVideos]);

  useEffect(() => {
    if (!activeVideo) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setActiveVideo(null);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeVideo]);

  function stopAllPreviews(exceptId?: number) {
    previewRefs.current.forEach((el, id) => {
      if (id !== exceptId) {
        el.pause();
        try {
          el.currentTime = 0;
        } catch {
          // Ignore seek reset if metadata is not yet loaded
        }
      }
    });
  }

  function handlePreviewEnter(videoId: number) {
    if (!canHover) return;
    stopAllPreviews(videoId);
    setHoveredVideoId(videoId);
    const el = previewRefs.current.get(videoId);
    if (el) {
      el.muted = true;
      el.play().catch(() => {
        // Ignore autoplay promise rejections cleanly
      });
    }
  }

  function handlePreviewLeave(videoId: number) {
    if (!canHover) return;
    setHoveredVideoId((prev) => (prev === videoId ? null : prev));
    const el = previewRefs.current.get(videoId);
    if (el) {
      el.pause();
      try {
        el.currentTime = 0;
      } catch {
        // Ignore seek reset if metadata is not yet loaded
      }
    }
  }

  function handleOpenVideoModal(video: WorkshopVideoItem) {
    stopAllPreviews();
    setHoveredVideoId(null);
    setActiveVideo(video);
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#262A32]">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            Our Workshop Videos
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7]">
            Watch How We Create Quality Fabrication Products
          </h1>
          <p className="text-sm sm:text-base text-[#B8BFC9]">
            Watch real gate manufacturing, grill welding, steel swing fabrication,
            metal cutting, finishing, and completed metalwork from our Sundargarh workshop.
          </p>
        </div>

        <Link
          to="/quote"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] whitespace-nowrap self-start lg:self-auto"
        >
          Request Custom Work
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Category Filter Bar */}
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
          All Videos
        </button>
        {VIDEO_CATEGORIES.map((cat) => (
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

      {/* Video Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="aspect-video rounded-xl bg-[#121418] border border-[#262A32] animate-pulse"
            />
          ))}
        </div>
      ) : videos.length === 0 ? (
        <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-10 text-center space-y-4">
          <Film className="w-10 h-10 text-[#D4AF37]/70 mx-auto" />
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-[#F4F5F7]">
              No workshop videos published{' '}
              {selectedCategory === 'ALL' ? 'yet' : `under ${selectedCategory}`}
            </h2>
            <p className="text-sm text-[#868F9B] max-w-lg mx-auto">
              We only display authentic videos recorded inside our Sundargarh workshop.
              The shop owner can upload and publish workshop manufacturing videos from
              the Admin Dashboard.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-1">
            {selectedCategory !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className="px-4 py-2 rounded-lg border border-[#262A32] text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37] cursor-pointer"
              >
                Show All Categories
              </button>
            )}
            <Link
              to="/gallery"
              className="px-4 py-2 rounded-lg border border-[#262A32] bg-[#0B0C0E] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60"
            >
              Browse Photo Gallery
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {videos.map((video) => {
            const isPreviewing = canHover && hoveredVideoId === video.id;

            return (
              <article
                key={video.id}
                className="group bg-[#121418] border border-[#262A32] rounded-xl overflow-hidden flex flex-col hover:border-[#D4AF37]/60 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleOpenVideoModal(video)}
                  onMouseEnter={() => handlePreviewEnter(video.id)}
                  onMouseLeave={() => handlePreviewLeave(video.id)}
                  className="relative aspect-video w-full overflow-hidden bg-[#08090B] cursor-pointer text-left"
                >
                  {video.thumbnailUrl && (
                    <SafeImage
                      src={video.thumbnailUrl}
                      alt={video.title}
                      className={`w-full h-full object-cover transition-all duration-300 ${
                        isPreviewing ? 'opacity-0' : 'opacity-100 group-hover:scale-[1.03]'
                      }`}
                    />
                  )}

                  <video
                    ref={(el) => {
                      if (el) {
                        previewRefs.current.set(video.id, el);
                      } else {
                        previewRefs.current.delete(video.id);
                      }
                    }}
                    src={video.mediaUrl}
                    poster={video.thumbnailUrl || undefined}
                    preload="metadata"
                    muted
                    loop
                    playsInline
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                      isPreviewing || !video.thumbnailUrl ? 'opacity-100' : 'opacity-0'
                    }`}
                  />

                  {isPreviewing ? (
                    <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/75 border border-[#262A32] text-[11px] font-medium text-[#F4F5F7] pointer-events-none">
                      <VolumeX className="w-3 h-3 text-[#D4AF37]" />
                      Preview · Click for sound
                    </span>
                  ) : (
                    <div className="absolute inset-0 bg-black/35 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                      <span className="w-14 h-14 rounded-full bg-[#D4AF37] text-[#0B0C0E] flex items-center justify-center shadow-lg transition-transform duration-200 group-hover:scale-105">
                        <Play className="w-6 h-6 ml-0.5 fill-current" />
                      </span>
                    </div>
                  )}
                </button>

                <div className="p-5 flex-1 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#868F9B]">
                    <span className="text-[#D4AF37] font-medium truncate">
                      {video.category}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                      <Calendar className="w-3 h-3" />
                      {formatDate(video.createdAt)}
                    </span>
                  </div>

                  <h2 className="text-base font-semibold text-[#F4F5F7] leading-snug">
                    {video.title}
                  </h2>

                  {video.description && (
                    <p className="text-xs sm:text-sm text-[#868F9B] leading-relaxed line-clamp-2">
                      {video.description}
                    </p>
                  )}

                  <div className="mt-auto pt-3 border-t border-[#262A32]">
                    <button
                      type="button"
                      onClick={() => handleOpenVideoModal(video)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37] hover:text-[#E5C558] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Watch Video
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Responsive Full Video Player Modal (with sound & full playback controls) */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#121418] border border-[#262A32] rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#262A32]">
              <div className="min-w-0">
                <p className="text-xs text-[#D4AF37] font-medium">{activeVideo.category}</p>
                <h3 className="text-base font-semibold text-[#F4F5F7] truncate">
                  {activeVideo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video player"
                className="p-2 rounded-lg bg-[#0B0C0E] text-[#F4F5F7] hover:text-[#D4AF37] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-black aspect-video w-full">
              <video
                key={activeVideo.id}
                src={activeVideo.mediaUrl}
                poster={activeVideo.thumbnailUrl || undefined}
                controls
                autoPlay
                muted={false}
                playsInline
                className="w-full h-full object-contain"
              />
            </div>

            <div className="p-5 border-t border-[#262A32] space-y-1.5">
              <p className="text-xs text-[#868F9B] font-mono tabular-nums">
                Uploaded {formatDate(activeVideo.createdAt)}
              </p>
              {activeVideo.description && (
                <p className="text-sm text-[#B8BFC9] leading-relaxed">
                  {activeVideo.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
