import { Phone, MapPin, MessageCircle, ExternalLink, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { SafeImage } from '../components/SafeImage.tsx';
import { CustomQuoteForm } from '../components/CustomQuoteForm.tsx';

export function ContactPage() {
  const { settings, buildWhatsAppUrl, buildGoogleMapsUrl } = useApp();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-12">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
          Contact Us
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7]">
          Reach {settings.businessName}
        </h1>
        <p className="text-sm sm:text-base text-[#B8BFC9]">
          Call, message on WhatsApp, or visit our workshop in Sundargarh to discuss
          custom fabrication, pricing, and site measurements.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-2xl overflow-hidden border border-[#262A32] bg-[#121418]">
            <SafeImage
              src="/assets/aistudio/WhatsApp_Image_2026-11-24_at_12.15.16_f3ba0c8f.jpeg"
              alt="RAZA FABRICATION Shop Front"
              className="w-full h-64 object-cover"
            />
            <div className="p-5 space-y-4">
              <div className="flex items-start gap-2.5 text-sm text-[#F4F5F7]">
                <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" />
                <div>
                  <p className="font-semibold">{settings.businessName}</p>
                  <p className="text-[#B8BFC9] mt-0.5">{settings.address}</p>
                </div>
              </div>

              {settings.openingHours && (
                <div className="flex items-start gap-2.5 text-sm text-[#B8BFC9]">
                  <Clock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                  <span>{settings.openingHours}</span>
                </div>
              )}

              <a
                href={buildGoogleMapsUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#262A32] bg-[#0B0C0E] text-xs font-semibold text-[#D4AF37] hover:border-[#D4AF37] transition-colors"
              >
                Open Location in Google Maps
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="bg-[#121418] border border-[#262A32] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[#F4F5F7]">
              Direct Phone &amp; WhatsApp
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono tabular-nums">
              <a
                href={`tel:${settings.phone1}`}
                className="flex items-center gap-2.5 p-3 rounded-lg bg-[#0B0C0E] border border-[#262A32] hover:border-[#D4AF37]/60"
              >
                <Phone className="w-4 h-4 text-[#D4AF37]" />
                <span className="text-sm font-medium text-[#F4F5F7]">
                  {settings.phone1}
                </span>
              </a>
              <a
                href={`tel:${settings.phone2}`}
                className="flex items-center gap-2.5 p-3 rounded-lg bg-[#0B0C0E] border border-[#262A32] hover:border-[#D4AF37]/60"
              >
                <Phone className="w-4 h-4 text-[#D4AF37]" />
                <span className="text-sm font-medium text-[#F4F5F7]">
                  {settings.phone2}
                </span>
              </a>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={buildWhatsAppUrl(
                  settings.phone1,
                  'Hello RAZA FABRICATION, I would like to enquire about a steel/iron project.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-[#D4AF37] text-[#0B0C0E] text-xs font-semibold hover:bg-[#E5C558]"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp {settings.phone1}
              </a>
              <a
                href={buildWhatsAppUrl(
                  settings.phone2,
                  'Hello RAZA FABRICATION, I would like to enquire about a steel/iron project.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border border-[#262A32] bg-[#0B0C0E] text-xs font-medium text-[#F4F5F7] hover:border-[#D4AF37]/60"
              >
                <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                WhatsApp {settings.phone2}
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <CustomQuoteForm
            enquiryType="CONTACT"
            title="Send a Message or Design Enquiry"
            subtitle="Have measurements, a site photo, or questions about gates, grills, railings, or swings? Send us your details below."
          />
        </div>
      </div>
    </div>
  );
}
