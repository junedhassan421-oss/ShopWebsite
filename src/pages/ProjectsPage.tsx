import { Link } from 'react-router-dom';
import { MapPin, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';

export function ProjectsPage() {
  const { projects } = useApp();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#262A32]">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
            Our Projects
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7]">
            Completed Work &amp; Workshop Builds
          </h1>
          <p className="text-sm sm:text-base text-[#B8BFC9]">
            Real fabrication work built and installed by RAZA FABRICATION across
            Sundargarh.
          </p>
        </div>

        <Link
          to="/quote"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] whitespace-nowrap"
        >
          Start Your Project
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((proj) => (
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
            <div className="p-5 flex-1 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs text-[#868F9B]">
                <span className="text-[#D4AF37] font-medium">{proj.category}</span>
                <span aria-hidden="true">·</span>
                <span>{proj.material}</span>
              </div>
              <h2 className="text-lg font-semibold text-[#F4F5F7]">{proj.title}</h2>
              <p className="text-sm text-[#B8BFC9] leading-relaxed flex-1">
                {proj.description}
              </p>
              <div className="pt-3 border-t border-[#262A32] flex items-center gap-1.5 text-xs text-[#868F9B]">
                <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>{proj.location}</span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
