"use client";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  variant?: "light" | "dark";
}

const SIZE_CLASSES = {
  sm: "w-9 h-9 rounded-xl p-0.5",
  md: "w-11 h-11 rounded-xl p-0.5",
  lg: "w-16 h-16 rounded-2xl p-1",
};

/**
 * Renders the ECO POINT emblem filling a clean rounded badge
 * so it remains crisp, bold, and proportional across all viewports.
 */
export default function BrandLogo({
  size = "md",
  variant = "light",
}: BrandLogoProps) {
  return (
    <div
      className={`shrink-0 flex items-center justify-center shadow-sm overflow-hidden ${SIZE_CLASSES[size]} ${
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
