"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase";
import {
  LayoutDashboard,
  CheckCircle,
  Gift,
  ClipboardList,
  Target,
  LogOut,
  User,
  Users,
  MapPin,
  LifeBuoy,
} from "lucide-react";
import MobileNav from "@/components/MobileNav";
import BrandLogo from "@/components/BrandLogo";

interface Profile {
  id: string;
  full_name: string;
}

export default function AdminLayout({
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
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
    {
      href: "/admin/verifikasi",
      label: "Verifikasi Sampah",
      icon: CheckCircle,
    },
    { href: "/admin/merchandise", label: "Merchandise", icon: Gift },
    { href: "/admin/klaim", label: "Riwayat Klaim", icon: ClipboardList },
    { href: "/admin/challenges", label: "Kelola Misi", icon: Target },
    { href: "/admin/dropbox", label: "Drop-Box", icon: MapPin },
    { href: "/admin/bantuan", label: "Help Desk", icon: LifeBuoy },
    { href: "/admin/mahasiswa", label: "Mahasiswa", icon: Users },
    { href: "/admin/profile", label: "Profil", icon: User },
  ];

  const mobileMenu = [
    { href: "/admin", label: "Dashboard", icon: <LayoutDashboard size={20} /> },
    { href: "/admin/merchandise", label: "Merch", icon: <Gift size={20} /> },
    {
      href: "/admin/verifikasi",
      label: "Verifikasi",
      icon: <CheckCircle size={22} />,
      isPrimary: true,
    },
    { href: "/admin/challenges", label: "Misi", icon: <Target size={20} /> },
    { href: "/admin/profile", label: "Profil", icon: <User size={20} /> },
  ];

  return (
    <div className="min-h-screen bg-[#f2f5f3] flex flex-col md:flex-row">
      {/* Navigasi Mobile */}
      <MobileNav
        appName="ECO POINT"
        panelLabel="Admin Panel"
        role="admin"
        variant="dark"
        items={mobileMenu}
      />

      {/* Sidebar Desktop - Dark Green */}
      <aside className="hidden md:flex md:w-56 lg:w-64 shrink-0 bg-[#122b1f] p-5 flex-col sticky top-0 h-screen">
        {/* Branding */}
        <div className="flex items-center gap-3 mb-10">
          <BrandLogo size="md" variant="dark" />
          <div>
            <h1 className="text-base font-bold text-white [font-family:var(--font-geom)] tracking-wide">
              ECO POINT
            </h1>
            <p className="text-[10px] text-white/60 leading-tight">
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
                    : "text-white/70 hover:bg-white/10 hover:text-white font-medium"
                }`}
              >
                <Icon size={18} />
                <span>{m.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User + Logout */}
        <div className="border-t border-white/10 pt-4 mt-4">
          <Link
            href="/admin/profile"
            className={`flex items-center gap-3 mb-3 px-2 py-2 rounded-xl transition-colors ${
              pathname === "/admin/profile"
                ? "bg-white/15 ring-1 ring-white/25"
                : "hover:bg-white/10"
            }`}
            title="Buka halaman Profil Admin"
          >
            <div className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center font-bold text-sm shrink-0">
              {(profile?.full_name || "A").charAt(0).toUpperCase()}
            </div>
            <div className="overflow-hidden min-w-0">
              <p className="text-sm font-bold text-white truncate">
                {profile?.full_name || "Admin"}
              </p>
              <p className="text-[11px] text-white/60 truncate">
                Administrator · Profil
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors text-sm font-medium disabled:opacity-50"
          >
            <LogOut size={18} />
            <span>{signingOut ? "Keluar..." : "Keluar"}</span>
          </button>
        </div>
      </aside>

      {/* Konten */}
      <main className="flex-1 min-w-0 p-4 pb-24 md:pb-6 md:p-6 lg:pb-8 lg:p-8 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
