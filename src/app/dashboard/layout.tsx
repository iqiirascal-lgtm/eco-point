"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase";
import {
  LayoutDashboard,
  Upload,
  Gift,
  Trophy,
  Target,
  History,
  LogOut,
  Plus,
  User,
  HelpCircle,
} from "lucide-react";
import MobileNav from "@/components/MobileNav";
import BrandLogo from "@/components/BrandLogo";

interface Profile {
  id: string;
  full_name: string;
  points: number;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const pathname = usePathname();
  const supabase = createClient();

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
    } catch {
      // tetap keluar ke halaman utama
    }
    window.location.assign("/");
  };

  useEffect(() => {
    const fetchProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("users")
        .select("*")
        .eq("id", user.id)
        .single();
      setProfile(data);
    };
    fetchProfile();
  }, []);

  const menu = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/dashboard/upload", label: "Setor Sampah", icon: Upload },
    { href: "/dashboard/merchandise", label: "Tukar Poin", icon: Gift },
    { href: "/dashboard/leaderboard", label: "Peringkat", icon: Trophy },
    { href: "/dashboard/challenges", label: "Misi", icon: Target },
    { href: "/dashboard/history", label: "Riwayat Poin", icon: History },
    { href: "/dashboard/bantuan", label: "Bantuan", icon: HelpCircle },
    { href: "/dashboard/profile", label: "Profil", icon: User },
  ];

  const mobileMenu = [
    { href: "/dashboard", label: "Dashboard", icon: <LayoutDashboard size={20} /> },
    { href: "/dashboard/challenges", label: "Misi", icon: <Target size={20} /> },
    {
      href: "/dashboard/upload",
      label: "Setor",
      icon: <Plus size={24} />,
      isPrimary: true,
    },
    { href: "/dashboard/merchandise", label: "Merch", icon: <Gift size={20} /> },
    { href: "/dashboard/profile", label: "Profil", icon: <User size={20} /> },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7f4] relative [font-family:var(--font-poppins)]">
      {/* Navigasi Mobile */}
      <MobileNav
        appName="ECO POINT"
        panelLabel="Student Panel"
        role="student"
        items={mobileMenu}
      />

      <div className="flex relative">
        {/* Split Forest Header Banner (Konsep 4) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[156px] md:h-[192px] bg-gradient-to-br from-[#2d6a4f] via-[#367c5c] to-[#1e5245] rounded-b-[28px] md:rounded-b-[42px] overflow-hidden shadow-sm z-0"
        >
          <div
            className="absolute -top-16 -right-12 w-72 h-72 rounded-full opacity-20"
            style={{
              background:
                "radial-gradient(circle, rgba(255,255,255,0.55) 0%, transparent 65%)",
            }}
          />
          <div
            className="absolute -bottom-24 left-1/4 w-80 h-80 rounded-full opacity-15"
            style={{
              background:
                "radial-gradient(circle, rgba(149,213,178,0.65) 0%, transparent 68%)",
            }}
          />
        </div>

        {/* Sidebar Desktop */}
        <aside className="hidden md:flex md:w-56 lg:w-64 shrink-0 bg-white rounded-2xl shadow-lg m-4 p-5 flex-col sticky top-4 h-[calc(100vh-2rem)] z-10">
          {/* Branding */}
          <div className="flex items-center gap-3 mb-8">
            <BrandLogo size="md" />
            <div>
              <h1 className="text-base font-bold text-darkgray [font-family:var(--font-geom)] tracking-wide">
                ECO POINT
              </h1>
              <p className="text-[10px] text-darkgray-medium leading-tight">
                UPJ Campus Waste Management
              </p>
            </div>
          </div>

          {/* Menu */}
          <nav className="flex-1 space-y-1 overflow-y-auto">
            {menu.map((m) => {
              const isActive = pathname === m.href;
              const Icon = m.icon;
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm transition-colors ${
                    isActive
                      ? "bg-sage text-white font-bold shadow-sm"
                      : "text-darkgray-medium hover:bg-sage/10 hover:text-sage font-medium"
                  }`}
                >
                  <Icon size={18} />
                  <span>{m.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* User Info + Logout */}
          <div className="border-t border-lightgray pt-4 mt-4">
            <Link
              href="/dashboard/profile"
              className={`flex items-center gap-3 mb-3 px-2 py-2 rounded-xl transition-colors ${
                pathname === "/dashboard/profile"
                  ? "bg-sage/10 ring-1 ring-sage/25"
                  : "hover:bg-sage/10"
              }`}
              title="Buka halaman Profil Saya"
            >
              <div className="w-10 h-10 rounded-full bg-teal/10 text-teal flex items-center justify-center font-bold text-sm shrink-0">
                {(profile?.full_name || "U").charAt(0).toUpperCase()}
              </div>
              <div className="overflow-hidden min-w-0">
                <p className="text-sm font-bold text-darkgray truncate">
                  {profile?.full_name || "Mahasiswa"}
                </p>
                <p className="text-[11px] text-darkgray-medium truncate">
                  {profile?.points || 0} Poin · Profil
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-coral hover:bg-coral/10 transition-colors text-sm font-medium disabled:opacity-50"
            >
              <LogOut size={18} />
              <span>{signingOut ? "Keluar..." : "Keluar"}</span>
            </button>
          </div>
        </aside>

        {/* Konten */}
        <main className="student-split-main flex-1 min-w-0 p-4 pb-24 md:pb-6 md:pt-6 md:pr-6 lg:pb-8 lg:pt-8 lg:pr-8 relative z-10">
          {children}
        </main>
      </div>
    </div>
  );
}
