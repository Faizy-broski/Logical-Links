"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type CSSProperties } from "react";
import {
  LayoutDashboard,
  Truck,
  Bell,
  User,
  PanelLeft,
  Circle,
  LogOut,
  Globe,
  X,
  LifeBuoy,
  FileQuestion,
  Gift,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { getSidebarTheme, getSidebarThemeById } from "@/lib/utils/sidebar-theme";
import { useTheme } from "@/components/providers/theme-provider";
import { useAppearance } from "@/components/providers/appearance-provider";
import { useAuthStore } from "@/store/auth.store";
import { UserAvatar } from "@/components/ui/user-avatar";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { api } from "@/lib/api";

const NAVIGATION = [
  { label: "Dashboard", href: "/residential/dashboard", icon: LayoutDashboard },
  { label: "My Deliveries", href: "/residential/deliveries", icon: Truck },
  { label: "Book a Delivery", href: "/residential/quotations", icon: FileQuestion },
  { label: "Rewards", href: "/residential/rewards", icon: Gift },
  { label: "Alerts", href: "/residential/notifications", icon: Bell },
  { label: "Support", href: "/residential/support", icon: LifeBuoy },
  { label: "My Profile", href: "/residential/profile", icon: User },
];

type SidebarMode = "expanded" | "collapsed" | "hover";

interface Props {
  isOpen?: boolean;
  onClose?: () => void;
}

export default function ResidentialSidebar({ isOpen = false, onClose }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, refreshToken, clearAuth } = useAuthStore();

  const [mode, setMode] = useState<SidebarMode>("expanded");
  const [isHovered, setIsHovered] = useState(false);
  const [controlOpen, setControlOpen] = useState(false);

  const isExpanded = mode === "expanded" || (mode === "hover" && isHovered);

  useEffect(() => {
    const saved = localStorage.getItem(
      "residential-sidebar-mode",
    ) as SidebarMode | null;

    if (saved) setMode(saved);
  }, []);

  function changeMode(nextMode: SidebarMode) {
    setMode(nextMode);
    localStorage.setItem("residential-sidebar-mode", nextMode);
    setControlOpen(false);
  }

  async function signOut() {
    try {
      await api.post("/api/v1/auth/logout", {
        refreshToken,
        allDevices: false,
      });
    } catch (err) {
      console.warn("[Auth][ResidentialSidebar] Backend logout request failed:", err);
    }

    clearAuth();
    router.push("/login");
    router.refresh();
  }

  const { theme } = useTheme();
  const { sidebarSwatchId } = useAppearance();
  const sidebarTheme = getSidebarThemeById(sidebarSwatchId[theme]) ?? getSidebarTheme(user?.id);

  return (
    <TooltipProvider>
    <aside
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setControlOpen(false);
      }}
      style={
        {
          "--sidebar": sidebarTheme.bg,
          "--sidebar-secondary": sidebarTheme.secondary,
          "--sidebar-border": sidebarTheme.border,
        } as CSSProperties
      }
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-sidebar-border bg-sidebar transition-all duration-300 ease-out lg:relative lg:translate-x-0",
        isExpanded ? "w-62" : "w-[72px]",
        isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
      )}
    >
      {/* Header */}
      <div
        className={cn(
          "flex h-16 items-center border-b border-sidebar-border px-4",
          isExpanded ? "justify-between" : "justify-center",
        )}
      >
        <Link
          href="/residential/dashboard"
          className={cn(
            "flex min-w-0 items-center gap-2.5",
            !isExpanded && "justify-center",
          )}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Image
              src="/logical-links-logo.png"
              alt="Logical Links"
              width={22}
              height={22}
              className="h-auto w-10 object-contain"
            />
          </div>

          {isExpanded && (
            <div className="min-w-0">
              <h2 className="truncate text-[13px] font-semibold tracking-wide text-white">
                Logical Links
              </h2>
              <p className="truncate text-[11px] text-zinc-500">
                My Deliveries
              </p>
            </div>
          )}
        </Link>

        {isExpanded && (
          <button
            type="button"
            aria-label="Close menu"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/5 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <div className="space-y-0.5">
          {NAVIGATION.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className={cn(
                      "group flex items-center rounded-xl text-[13px] font-medium transition-all",
                      isExpanded
                        ? "gap-2.5 px-3 py-2.5"
                        : "justify-center px-0 py-3",
                      active
                        ? "bg-primary text-primary-foreground shadow-md"
                        : "text-zinc-300 hover:bg-sidebar-secondary hover:text-white",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {isExpanded && <span>{item.label}</span>}
                  </Link>
                </TooltipTrigger>
                {!isExpanded && (
                  <TooltipContent side="right">{item.label}</TooltipContent>
                )}
              </Tooltip>
            );
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="space-y-2 border-t border-sidebar-border p-3">
        {/* User card */}
        {isExpanded ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-white/5 bg-sidebar-secondary p-2.5">
            <UserAvatar
              name={user?.fullName}
              avatarUrl={user?.avatarUrl}
              size="md"
              rounded="xl"
            />

            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-white">
                {user?.fullName ?? "Customer"}
              </p>
              <p className="truncate text-[11px] text-zinc-400">
                {user?.email ?? ""}
              </p>
              <span className="text-[10px] text-primary">Residential</span>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <UserAvatar
              name={user?.fullName}
              avatarUrl={user?.avatarUrl}
              size="md"
              rounded="xl"
            />
          </div>
        )}

        <Tooltip>
          <TooltipTrigger asChild>
            <Link
              href="/"
              className={cn(
                "flex w-full items-center rounded-xl text-[13px] font-medium text-zinc-400 transition-colors hover:bg-sidebar-secondary hover:text-white",
                isExpanded ? "gap-2.5 px-3 py-2" : "justify-center px-0 py-3",
              )}
            >
              <Globe className="h-4 w-4 shrink-0" />
              {isExpanded && "Back to Website"}
            </Link>
          </TooltipTrigger>
          {!isExpanded && <TooltipContent side="right">Back to Website</TooltipContent>}
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={signOut}
              className={cn(
                "flex w-full items-center rounded-xl text-[13px] font-medium text-zinc-400 transition-colors hover:bg-sidebar-secondary hover:text-white",
                isExpanded ? "gap-2.5 px-3 py-2" : "justify-center px-0 py-3",
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {isExpanded && "Sign Out"}
            </button>
          </TooltipTrigger>
          {!isExpanded && <TooltipContent side="right">Sign Out</TooltipContent>}
        </Tooltip>

        {/* Sidebar Control */}
        <div className="relative">
          {controlOpen && (
            <div className="absolute bottom-12 left-0 w-60 overflow-hidden rounded-lg border border-sidebar-border bg-[#232323] shadow-2xl">
              <div className="border-b border-white/10 px-4 py-3 text-sm font-medium text-zinc-400">
                Sidebar control
              </div>

              <button
                type="button"
                onClick={() => changeMode("expanded")}
                className="flex w-full items-center gap-3 px-5 py-3 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                {mode === "expanded" ? (
                  <Circle className="h-3 w-3 fill-zinc-300" />
                ) : (
                  <span className="h-3 w-3" />
                )}
                Expanded
              </button>

              <button
                type="button"
                onClick={() => changeMode("collapsed")}
                className="flex w-full items-center gap-3 px-5 py-3 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                {mode === "collapsed" ? (
                  <Circle className="h-3 w-3 fill-zinc-300" />
                ) : (
                  <span className="h-3 w-3" />
                )}
                Collapsed
              </button>

              <button
                type="button"
                onClick={() => changeMode("hover")}
                className="flex w-full items-center gap-3 px-5 py-3 text-sm font-medium text-zinc-300 hover:bg-white/5"
              >
                {mode === "hover" ? (
                  <Circle className="h-3 w-3 fill-zinc-300" />
                ) : (
                  <span className="h-3 w-3" />
                )}
                Expand on hover
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setControlOpen((prev) => !prev)}
            className={cn(
              "flex h-9 w-full items-center rounded-xl border border-white/5 text-zinc-400 transition-colors hover:bg-sidebar-secondary hover:text-white",
              isExpanded ? "gap-2.5 px-3" : "justify-center px-0",
            )}
          >
            <PanelLeft className="h-4 w-4" />
            {isExpanded && (
              <span className="text-[13px] font-medium">
                Sidebar control
              </span>
            )}
          </button>
        </div>

        {isExpanded && (
          <p className="text-center text-[10px] text-zinc-600">
            © 2026 Logical Links
          </p>
        )}
      </div>
    </aside>
    </TooltipProvider>
  );
}
