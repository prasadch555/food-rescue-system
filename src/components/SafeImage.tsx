import React, { useState } from 'react';
import { Utensils } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#1B5E3F]/10 via-[#FAF7F0] to-[#D96B27]/10 text-[#1B5E3F] p-4 text-center ${className}`}
      >
        <Utensils className="w-7 h-7 opacity-70 mb-2" />
        <span className="text-xs font-medium text-[#1E2421]/75 line-clamp-2">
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
};
