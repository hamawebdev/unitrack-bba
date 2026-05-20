"use client";

import {
  AlarmClock,
  Bell,
  BookOpen,
  CalendarDays,
  Download,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Layers,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { useAuth } from "@/lib/auth/auth-context";
import { can, type Permission } from "@/lib/auth/permissions";

interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  /** When set, the item is shown only to roles holding this permission. */
  permission?: Permission;
}

const MAIN_NAV: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Module Tracking", href: "/modules", icon: BookOpen },
  { title: "Delay Management", href: "/delays", icon: AlarmClock },
  { title: "Meetings", href: "/meetings", icon: CalendarDays },
  { title: "Meeting Reports", href: "/reports", icon: FileText },
  { title: "Alerts", href: "/alerts", icon: Bell },
];

const MANAGE_NAV: NavItem[] = [
  {
    title: "Academic Structure",
    href: "/academic",
    icon: Layers,
    permission: "academic.manage",
  },
  { title: "Users", href: "/users", icon: Users, permission: "users.manage" },
  {
    title: "Data Export",
    href: "/export",
    icon: Download,
    permission: "export.run",
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { user } = useAuth();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const visibleManageNav = MANAGE_NAV.filter(
    (item) => !item.permission || can(user?.role, item.permission),
  );

  const renderItem = (item: NavItem) => (
    <SidebarMenuItem key={item.href}>
      <SidebarMenuButton asChild isActive={isActive(item.href)} tooltip={item.title}>
        <Link href={item.href}>
          <item.icon />
          <span>{item.title}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/dashboard">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <GraduationCap className="size-5" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">UniTrack</span>
                  <span className="truncate text-xs text-muted-foreground">
                    Module Tracking
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{MAIN_NAV.map(renderItem)}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {visibleManageNav.length > 0 && (
          <SidebarGroup>
            <SidebarGroupLabel>Administration</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{visibleManageNav.map(renderItem)}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        )}
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  );
}
