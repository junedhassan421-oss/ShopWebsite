import { useState } from 'react';
import { Hammer } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({
  src,
  alt,
  className = '',
  fallbackLabel,
}: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#16191F] to-[#0E1014] border border-[#262A32] text-[#868F9B] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Hammer className="w-7 h-7 text-[#D4AF37]/70 mb-2" />
        <span className="text-xs font-medium text-[#B8BFC9] max-w-[18ch] truncate">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
