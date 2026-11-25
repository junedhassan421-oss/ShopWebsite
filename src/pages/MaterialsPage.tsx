import { Link } from 'react-router-dom';
import { Check, ArrowRight } from 'lucide-react';

const MATERIAL_GROUPS = [
  {
    title: 'Stainless Steel (202 & 304 Grade)',
    applications: 'Main Gates · Balcony & Staircase Railings · Decorative Swings',
    summary:
      'Corrosion-resistant stainless steel pipes, square tubes, and flat sheets selected for clean welds and lasting metallic sheen.',
    specs: [
      '304 Grade recommended for exterior gates, rain-exposed railings, and outdoor swings',
      '202 Grade suitable for covered staircases and interior metalwork',
      'Available in Mirror Polish or Satin Brushed finishes',
      'Custom wall thickness matched to structural span',
    ],
  },
  {
    title: 'Mild Steel & Wrought Iron',
    applications: 'Driveway Gates · Window Security Grills · Swing A-Frames',
    summary:
      'High-strength solid square bars, angle irons, and heavy structural tubing engineered for maximum security and hand-forged scroll detailing.',
    specs: [
      'Solid square and round bars (10mm, 12mm, 16mm, and heavy sections)',
      'Hand-formed C-scrolls, S-scrolls, spearheads, and rosette accents',
      'Heavy-duty ball-bearing hinges and lock-box housings',
      'Built to custom masonry pillar and window opening sizes',
    ],
  },
  {
    title: 'Surface Coatings & Protective Finishes',
    applications: 'Anti-Rust Protection · Custom Architectural Colors',
    summary:
      'Every mild steel and iron piece receives thorough weld grinding and rust-inhibiting base coats before final finishing.',
    specs: [
      'Red-oxide and zinc-rich anti-corrosion primer base coat',
      'Matte black, metallic silver, classic white, or custom enamel finishes',
      'Optional antique gold / bronze hand-brushed highlight detailing',
      'Powder-coating options for weather-exposed steel swings and gates',
    ],
  },
];

export function MaterialsPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-12">
      <div className="max-w-3xl space-y-3 pb-6 border-b border-[#262A32]">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
          Materials &amp; Finishes
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7]">
          Steel &amp; Iron Specifications
        </h1>
        <p className="text-sm sm:text-base text-[#B8BFC9]">
          RAZA FABRICATION fabricates exclusively in stainless steel, mild steel, and
          wrought iron. We do not manufacture or supply aluminium products.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {MATERIAL_GROUPS.map((group) => (
          <div
            key={group.title}
            className="bg-[#121418] border border-[#262A32] rounded-2xl p-6 space-y-5 flex flex-col"
          >
            <div>
              <p className="text-xs text-[#D4AF37] font-medium">{group.applications}</p>
              <h2 className="font-display text-xl font-bold text-[#F4F5F7] mt-1">
                {group.title}
              </h2>
              <p className="text-sm text-[#868F9B] mt-2 leading-relaxed">
                {group.summary}
              </p>
            </div>

            <ul className="space-y-2.5 pt-3 border-t border-[#262A32] flex-1">
              {group.specs.map((spec) => (
                <li
                  key={spec}
                  className="flex items-start gap-2.5 text-xs sm:text-sm text-[#B8BFC9]"
                >
                  <Check className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <span>{spec}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-[#F4F5F7]">
            Not sure which steel grade or iron bar gauge suits your project?
          </h3>
          <p className="text-sm text-[#868F9B] mt-1">
            Visit our Rangadibba workshop or request a custom quote and we will recommend
            the right material.
          </p>
        </div>
        <Link
          to="/quote"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558] whitespace-nowrap shrink-0"
        >
          Request Material Advice
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
