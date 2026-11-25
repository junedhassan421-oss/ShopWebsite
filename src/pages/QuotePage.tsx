import { CustomQuoteForm } from '../components/CustomQuoteForm.tsx';

export function QuotePage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF37]">
          Custom Fabrication
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F4F5F7]">
          Get a Custom Workshop Quote
        </h1>
        <p className="text-sm sm:text-base text-[#B8BFC9]">
          Tell us the dimensions, material (Stainless Steel, Mild Steel, or Wrought Iron),
          quantity, and attach a reference photo if you have a design in mind.
        </p>
      </div>

      <CustomQuoteForm enquiryType="QUOTE" />
    </div>
  );
}
