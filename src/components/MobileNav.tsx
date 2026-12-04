"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import NotificationBell from "@/components/NotificationBell";

const SUBPAGE_TITLES: Record<string, string> = {
  "/dashboard/bantuan": "Pusat Bantuan",
  "/dashboard/leaderboard": "Papan Peringkat",
  "/dashboard/history": "Riwayat Poin",
  "/admin/klaim": "Riwayat Klaim",
  "/admin/dropbox": "Drop-Box Kampus",
  "/admin/bantuan": "Help Desk",
  "/admin/mahasiswa": "Data Mahasiswa",
};

export interface MobileNavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  isPrimary?: boolean;
}

interface Props {
  items: MobileNavItem[];
  appName: string;
  panelLabel: string;
  role: "student" | "admin";
  variant?: "light" | "dark";
}

export default function MobileNav({
  items,
  appName,
  panelLabel,
  role,
  variant = "light",
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const dark = variant === "dark";
  const isTopLevelTab = items.some((item) => item.href === pathname);
  const subpageTitle = SUBPAGE_TITLES[pathname] || appName;
  const fallbackHref = role === "admin" ? "/admin" : "/dashboard";

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  };

  return (
    <>
      {/* ===== Mobile Top Bar (Smartphone only) ===== */}
      <header
        className={`md:hidden sticky top-0 z-40 w-full px-4 py-2.5 flex items-center justify-between border-b shadow-sm ${
          dark
            ? "bg-[#122b1f] border-white/10"
            : "bg-white border-lightgray"
        }`}
      >
        {isTopLevelTab ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo size="sm" variant={variant} />
            <div className="min-w-0">
              <h1
                className={`text-sm font-bold [font-family:var(--font-geom)] tracking-wide truncate ${
                  dark ? "text-white" : "text-darkgray"
                }`}
              >
                {appName}
              </h1>
              <p
                className={`text-[10px] leading-tight truncate ${
                  dark ? "text-white/60" : "text-darkgray-medium"
                }`}
              >
                {panelLabel}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleBack}
              aria-label="Kembali"
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                dark
                  ? "bg-white/10 text-white hover:bg-white/20"
                  : "bg-sage/10 text-sage-dark hover:bg-sage/20"
              }`}
            >
              <ChevronLeft size={20} />
            </button>
            <div className="min-w-0">
              <h1
                className={`text-sm font-bold [font-family:var(--font-bricolage)] truncate ${
                  dark ? "text-white" : "text-darkgray"
                }`}
              >
                {subpageTitle}
              </h1>
              <p
                className={`text-[10px] leading-tight truncate ${
                  dark ? "text-white/60" : "text-darkgray-medium"
                }`}
              >
                {panelLabel}
              </p>
            </div>
          </div>
        )}

        <NotificationBell role={role} variant={variant} />
      </header>

      {/* ===== Mobile Bottom Navigation Bar (Smartphone only) ===== */}
      <nav
        aria-label="Navigasi bawah"
        className={`md:hidden fixed bottom-0 left-0 right-0 z-40 border-t px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] ${
          dark
            ? "bg-[#122b1f] border-white/10 shadow-[0_-4px_20px_rgba(0,0,0,0.2)]"
            : "bg-white border-lightgray shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
        }`}
      >
        <div className="grid grid-cols-5 items-end max-w-md mx-auto">
          {items.map((item) => {
            const isActive = pathname === item.href;

            if (item.isPrimary) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col items-center justify-end pb-0.5 group"
                >
                  <span
                    className={`-mt-6 w-12 h-12 rounded-full flex items-center justify-center shadow-lg transition-transform active:scale-95 ${
                      dark
                        ? "bg-sage text-white ring-4 ring-[#122b1f]"
                        : "bg-sage text-white ring-4 ring-white"
                    } ${isActive ? "bg-sage-dark" : "group-hover:bg-sage-dark"}`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`text-[10px] mt-1 leading-tight truncate max-w-full ${
                      isActive
                        ? dark
                          ? "text-sage-light font-bold"
                          : "text-sage font-bold"
                        : dark
                          ? "text-white/80 font-semibold"
                          : "text-darkgray font-semibold"
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-1 px-1 rounded-xl transition-colors min-w-0 ${
                  isActive
                    ? dark
                      ? "text-sage-light font-bold"
                      : "text-sage font-bold"
                    : dark
                      ? "text-white/65 hover:text-white font-medium"
                      : "text-darkgray-medium hover:text-sage font-medium"
                }`}
              >
                {item.icon}
                <span className="text-[10px] leading-tight truncate max-w-full">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
