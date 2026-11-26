"use client";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  variant?: "light" | "dark";
}

const SIZE_CLASSES = {
  sm: "w-9 h-9 rounded-xl p-1.5",
  md: "w-10 h-10 rounded-xl p-1.5",
  lg: "w-14 h-14 rounded-2xl p-2.5",
};

/**
 * Renders the ECO POINT emblem inside a clean, balanced rounded badge
 * so it remains sharp and proportional on both light and dark headers.
 */
export default function BrandLogo({
  size = "md",
  variant = "light",
}: BrandLogoProps) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center shadow-sm ${SIZE_CLASSES[size]} ${
        variant === "dark"
          ? "bg-white ring-1 ring-white/20"
          : "bg-white ring-1 ring-sage/15"
      }`}
    >
      <img
        src="/logo.png"
        alt="ECO POINT Logo"
        className="w-full h-full object-contain"
      />
    </div>
  );
}
