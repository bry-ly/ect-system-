"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu } from "@base-ui/react/menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useSignout } from "@/hooks/use-signout";
import { authClient } from "@/lib/auth-client";
import {
  CalendarCheckIcon,
  BookOpenIcon,
  UsersIcon,
  ChartBarIcon,
  SignOutIcon,
  CaretUpDownIcon,
  GearIcon,
  ShieldStarIcon,
  CalendarStarIcon,
  GaugeIcon,
  PlusIcon,
  type Icon,
} from "@phosphor-icons/react";
import { SettingsDialog } from "@/components/settings-dialog";

type NavItem = {
  href: string;
  label: string;
  icon: Icon;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

/**
 * Build the sidebar nav groups for a given role.
 *
 * The Attendance group is shown to everyone with /admin/** access
 * (faculty + admin). The Admin group is only visible to role='admin' and
 * contains tooling that operates across all users (user role management,
 * academic-period pinning, system-wide overview).
 *
 * Keep this pure and synchronous so it can be called once per render.
 */
function buildNavGroups(role: string): NavGroup[] {
  const groups: NavGroup[] = [
    {
      label: "Attendance",
      items: [
        { href: "/admin/sessions", label: "Sessions", icon: CalendarCheckIcon },
        { href: "/admin/courses", label: "Courses", icon: BookOpenIcon },
        { href: "/admin/students", label: "Students", icon: UsersIcon },
        { href: "/admin/reports", label: "Reports", icon: ChartBarIcon },
      ],
    },
  ];

  if (role === "admin") {
    groups.push({
      label: "Admin",
      items: [
        { href: "/admin/overview", label: "Overview", icon: GaugeIcon },
        { href: "/admin/users", label: "Users", icon: ShieldStarIcon },
        { href: "/admin/period", label: "Academic period", icon: CalendarStarIcon },
      ],
    });
  }

  return groups;
}

type SessionUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: string;
};

export default function AdminShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const navGroups = buildNavGroups(user.role);
  const allItems = navGroups.flatMap((g) => g.items);
  const activeItem = allItems.find(
    (n) => pathname === n.href || pathname.startsWith(`${n.href}/`)
  );
  const activeGroup = navGroups.find((g) => g.items.some((i) => i === activeItem));
  const isAdminUser = user.role === "admin";

  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-2">
            <Image
              src="/ECT-LOGO.png"
              alt="ECT Department logo"
              width={457}
              height={546}
              priority
              className="h-auto w-9 shrink-0"
            />
            <div className="flex flex-col">
              <span className="text-sm font-semibold">ECT System</span>
              <span className="text-muted-foreground text-xs">
                {isAdminUser ? "Admin dashboard" : "Faculty dashboard"}
              </span>
            </div>
          </div>
        </SidebarHeader>
        <Separator />
        <SidebarContent>
          {navGroups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {group.items.map((item) => {
                    const active =
                      pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                    const Icon = item.icon;
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          isActive={active}
                          render={
                            <Link href={item.href}>
                              <Icon weight={active ? "fill" : "regular"} />
                              <span>{item.label}</span>
                            </Link>
                          }
                        />
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <SettingsDialog
                trigger={
                  <SidebarMenuButton>
                    <GearIcon />
                    <span>Settings</span>
                  </SidebarMenuButton>
                }
              />
            </SidebarMenuItem>
            <SidebarMenuItem>
              <UserMenu user={user} />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="border-border flex h-12 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <div className="flex items-center gap-1.5 text-sm">
            {activeGroup && (
              <>
                <span className="text-muted-foreground">
                  {activeGroup.label}
                </span>
                <span className="text-muted-foreground/50">/</span>
              </>
            )}
            <span className="font-medium">{activeItem?.label ?? "Admin"}</span>
          </div>
        </header>
        <main className="flex flex-1 flex-col p-4 sm:p-6">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

function UserMenu({ user }: { user: SessionUser }) {
  const { isMobile } = useSidebar();
  const signOut = useSignout();
  const initials = getInitials(user.name, user.email);
  const [deviceSessions, setDeviceSessions] = React.useState<
    DeviceSession[] | null
  >(null);
  const [switching, setSwitching] = React.useState<string | null>(null);

  async function loadDeviceSessions() {
    if (deviceSessions !== null) return; // cached for this mount
    try {
      const res = await authClient.multiSession.listDeviceSessions();
      if (res.data) {
        setDeviceSessions(
          (res.data as unknown as DeviceSessionListItem[]).map((d) => ({
            sessionToken: d.session.token,
            userId: d.user.id,
            email: d.user.email,
            name: d.user.name ?? "",
            image: d.user.image ?? null,
          }))
        );
      } else {
        setDeviceSessions([]);
      }
    } catch {
      setDeviceSessions([]);
    }
  }

  async function handleSwitch(sessionToken: string) {
    if (switching) return;
    setSwitching(sessionToken);
    try {
      await authClient.multiSession.setActive({ sessionToken });
      // Hard reload so every server component picks up the new session.
      window.location.assign("/admin/sessions");
    } catch {
      setSwitching(null);
    }
  }

  // Other accounts on this device (excluding the currently active one).
  const others = (deviceSessions ?? []).filter((d) => d.userId !== user.id);

  return (
    <Menu.Root
      onOpenChange={(open) => {
        if (open) loadDeviceSessions();
      }}
    >
      <Menu.Trigger
        render={
          <SidebarMenuButton
            size="lg"
            className="data-[popup-open]:bg-sidebar-accent data-[popup-open]:text-sidebar-accent-foreground"
          />
        }
      >
        <Avatar>
          <AvatarImage
            src={user.image ?? undefined}
            alt={user.name}
            referrerPolicy="no-referrer"
          />
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
        <div className="grid flex-1 text-left leading-tight">
          <span className="truncate text-sm font-medium">{user.name}</span>
          <span className="text-muted-foreground truncate text-xs">
            {user.email}
          </span>
        </div>
        <CaretUpDownIcon className="ml-auto size-4 shrink-0" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          side={isMobile ? "top" : "right"}
          align="end"
          sideOffset={8}
          className="z-50"
        >
          <Menu.Popup
            className={cn(
              "bg-popover text-popover-foreground ring-foreground/10 min-w-72 rounded-none p-1 ring-1 outline-none",
              "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
              "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
            )}
          >
            <div className="flex items-center gap-2 px-2 py-2">
              <Avatar>
                <AvatarImage
                  src={user.image ?? undefined}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                />
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 leading-tight">
                <span className="truncate text-sm font-medium">
                  {user.name}
                </span>
                <span className="text-muted-foreground truncate text-xs">
                  {user.email}
                </span>
                <span className="text-muted-foreground truncate text-xs capitalize">
                  role: {user.role}
                </span>
              </div>
            </div>

            {others.length > 0 && (
              <>
                <Menu.Separator className="bg-border my-1 h-px" />
                <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  Switch account
                </div>
                {others.map((d) => {
                  const dInitials = getInitials(d.name, d.email);
                  const isSwitching = switching === d.sessionToken;
                  return (
                    <Menu.Item
                      key={d.sessionToken}
                      disabled={isSwitching}
                      onClick={() => handleSwitch(d.sessionToken)}
                      className={cn(
                        "flex cursor-default items-center gap-2 px-2 py-1.5 text-sm outline-none select-none",
                        "data-highlighted:bg-accent data-highlighted:text-accent-foreground",
                        "disabled:opacity-50"
                      )}
                    >
                      <Avatar size="sm">
                        <AvatarImage
                          src={d.image ?? undefined}
                          alt={d.name}
                          referrerPolicy="no-referrer"
                        />
                        <AvatarFallback>{dInitials}</AvatarFallback>
                      </Avatar>
                      <div className="flex min-w-0 flex-1 flex-col leading-tight">
                        <span className="truncate text-xs font-medium">
                          {d.name || "(no name)"}
                        </span>
                        <span className="text-muted-foreground truncate text-[10px]">
                          {d.email}
                        </span>
                      </div>
                    </Menu.Item>
                  );
                })}
              </>
            )}

            <Menu.Separator className="bg-border my-1 h-px" />
            <Menu.Item
              onClick={() => {
                window.location.assign("/sign-in");
              }}
              className={cn(
                "flex cursor-default items-center gap-2 px-2 py-1.5 text-sm outline-none select-none",
                "data-highlighted:bg-accent data-highlighted:text-accent-foreground"
              )}
            >
              <PlusIcon />
              Add another account
            </Menu.Item>
            <Menu.Item
              onClick={() => signOut()}
              className={cn(
                "flex cursor-default items-center gap-2 px-2 py-1.5 text-sm outline-none select-none",
                "data-highlighted:bg-accent data-highlighted:text-accent-foreground"
              )}
            >
              <SignOutIcon />
              Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** Raw shape better-auth returns from listDeviceSessions(). */
type DeviceSessionListItem = {
  session: { token: string };
  user: {
    id: string;
    email: string;
    name: string | null;
    image: string | null;
  };
};

/** Shape we carry through the menu state. */
type DeviceSession = {
  sessionToken: string;
  userId: string;
  email: string;
  name: string;
  image: string | null;
};

function getInitials(name: string, email: string): string {
  const trimmed = name.trim();
  if (trimmed) {
    const parts = trimmed.split(/\s+/).filter(Boolean);
    const letters = parts
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("");
    if (letters) return letters.toUpperCase();
  }
  return email[0]?.toUpperCase() ?? "?";
}
