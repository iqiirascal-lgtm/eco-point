"use client";

import { useEffect, useRef, useState } from "react";
import { Package } from "lucide-react";

interface MerchandiseImageProps {
  src: string | null;
  alt: string;
}

/**
 * Renders a merchandise product image with a smooth loading shimmer
 * and a styled placeholder fallback when no image is set or loading fails.
 */
export default function MerchandiseImage({ src, alt }: MerchandiseImageProps) {
  const [loadedForSrc, setLoadedForSrc] = useState<string | null>(null);
  const [erroredForSrc, setErroredForSrc] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (src && img && img.complete && img.naturalWidth > 0) {
      setLoadedForSrc(src);
    }
  }, [src]);

  const hasValidSrc = Boolean(src) && erroredForSrc !== src;
  const isLoaded = Boolean(src) && loadedForSrc === src;

  if (!hasValidSrc) {
    return (
      <div className="w-full aspect-square sm:aspect-auto sm:h-40 bg-gradient-to-br from-[#eef7f1] via-[#f6fbf8] to-[#e3f0e8] flex flex-col items-center justify-center gap-1.5 p-3">
        <div className="w-12 h-12 rounded-2xl bg-white/85 shadow-sm flex items-center justify-center">
          <Package className="text-sage" size={26} />
        </div>
        <span className="text-[10px] font-semibold text-sage-dark/75 tracking-wide">
          Eco Merch
        </span>
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-square sm:aspect-auto sm:h-40 bg-[#fbfcfb] overflow-hidden">
      {!isLoaded && (
        <div className="absolute inset-3 rounded-xl bg-lightgray/40 animate-pulse" />
      )}
      <img
        ref={imgRef}
        src={src!}
        alt={alt}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoadedForSrc(src)}
        onError={() => setErroredForSrc(src)}
        className={`w-full h-full object-contain p-2 sm:p-3 transition-opacity duration-200 ${
          isLoaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
