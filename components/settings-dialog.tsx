"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import {
  UserCircleIcon,
  PaletteIcon,
  DevicesIcon,
  SunIcon,
  MoonIcon,
  DesktopIcon,
  CheckIcon as CheckCircleIcon,
  type Icon,
} from "@phosphor-icons/react";

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { authClient } from "@/lib/auth-client";
import { SessionsSection } from "@/components/sessions-section";

type SectionKey = "account" | "appearance" | "sessions";

type NavItem = {
  value: SectionKey;
  label: string;
  icon: Icon;
};

const NAV: NavItem[] = [
  { value: "account", label: "Account", icon: UserCircleIcon },
  { value: "appearance", label: "Appearance", icon: PaletteIcon },
  { value: "sessions", label: "Sessions", icon: DevicesIcon },
];

// Stable no-op subscriber for useSyncExternalStore — mount flag.
const subscribeNoop = () => () => {};

/**
 * Two-pane settings dialog. Nav sidebar on the left (desktop) / horizontal
 * scrollable tabs on top (mobile). Content pane on the right / below.
 *
 * Sections are lazy — each section's heavy work (listing sessions, reading
 * the theme, pulling the client session) only runs when its tab is
 * actually rendered. The dialog content itself only mounts while `open`
 * so nothing fires on idle page loads.
 */
export function SettingsDialog({ trigger }: { trigger: React.ReactElement }) {
  const [open, setOpen] = React.useState(false);
  const [section, setSection] = React.useState<SectionKey>("account");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent
        size="xl"
        className="flex h-[90vh] max-h-[640px] flex-col gap-0 overflow-hidden p-0 sm:flex-row"
      >
        {/* visually-hidden title for a11y; the section headers are the
            visible ones */}
        <DialogTitle className="sr-only">Settings</DialogTitle>

        {/* Nav */}
        <aside
          aria-label="Settings navigation"
          className="bg-muted/30 border-border border-b p-2 sm:w-56 sm:shrink-0 sm:border-r sm:border-b-0 sm:p-3"
        >
          <h2 className="hidden px-2 pt-1 pb-3 text-sm font-semibold sm:block">
            Settings
          </h2>
          <nav className="flex gap-1 overflow-x-auto sm:flex-col">
            {NAV.map((item) => {
              const Icon = item.icon;
              const active = section === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setSection(item.value)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                    "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                    active
                      ? "bg-background text-foreground ring-foreground/10 ring-1 sm:ring-0 sm:bg-accent sm:text-accent-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/50"
                  )}
                >
                  <Icon
                    className="size-4 shrink-0"
                    weight={active ? "fill" : "regular"}
                  />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Content */}
        <div className="flex flex-1 flex-col overflow-y-auto p-4 sm:p-6">
          {section === "account" && <AccountSection />}
          {section === "appearance" && <AppearanceSection />}
          {section === "sessions" && <SessionsSection />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ─────────────── Account ─────────────── */

function AccountSection() {
  const { data, isPending } = authClient.useSession();
  const user = data?.user as
    | {
        name: string;
        email: string;
        image: string | null;
        role?: string;
        studentNumber?: string | null;
      }
    | undefined;

  const initials = user ? getInitials(user.name, user.email) : "??";

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Account"
        description="Your profile information. Name and photo are managed by your Google account — change them at myaccount.google.com."
      />

      {isPending || !user ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <Avatar size="lg">
              <AvatarImage
                src={user.image ?? undefined}
                alt={user.name}
                referrerPolicy="no-referrer"
              />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-base font-semibold">
                {user.name || "(no name)"}
              </span>
              <span className="text-muted-foreground truncate text-sm">
                {user.email}
              </span>
            </div>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2">
            <FieldRow label="Role">
              <Badge variant={user.role === "admin" ? "default" : "secondary"}>
                {user.role ?? "—"}
              </Badge>
            </FieldRow>
            <FieldRow label="Student number">
              <span className="text-muted-foreground text-sm">
                {user.studentNumber ?? "—"}
              </span>
            </FieldRow>
          </dl>

          <div className="border-border rounded-md border p-3 text-xs leading-relaxed">
            <p className="font-medium">Want to change your display name?</p>
            <p className="text-muted-foreground mt-0.5">
              Update it in your{" "}
              <a
                href="https://myaccount.google.com/personal-info"
                target="_blank"
                rel="noreferrer noopener"
                className="text-primary underline underline-offset-4"
              >
                Google account
              </a>
              , then sign out and back in. Students can also change their
              registered name from the Enrollment page.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted-foreground text-[10px] font-medium uppercase tracking-wider">
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

/* ─────────────── Appearance ─────────────── */

type ThemeOption = {
  value: "light" | "dark" | "system";
  label: string;
  icon: Icon;
};

const THEME_OPTIONS: ThemeOption[] = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: DesktopIcon },
];

const ACCENT_COLORS = [
  { value: "accent-blue", label: "Blue", swatch: "bg-[oklch(0.45_0.18_250)]" },
  { value: "accent-green", label: "Green", swatch: "bg-[oklch(0.45_0.16_155)]" },
  { value: "accent-violet", label: "Violet", swatch: "bg-[oklch(0.45_0.2_290)]" },
  { value: "accent-orange", label: "Orange", swatch: "bg-[oklch(0.55_0.18_50)]" },
  { value: "accent-rose", label: "Rose", swatch: "bg-[oklch(0.5_0.2_10)]" },
  { value: "accent-neutral", label: "Neutral", swatch: "bg-[oklch(0.3_0_0)]" },
] as const;

function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const current = mounted ? theme ?? "system" : null;

  const [accent, setAccent] = React.useState<string>(() => {
    if (typeof window === "undefined") return "accent-blue";
    return localStorage.getItem("accent-color") ?? "accent-blue";
  });

  function handleAccent(value: string) {
    const root = document.documentElement;
    ACCENT_COLORS.forEach((c) => root.classList.remove(c.value));
    root.classList.add(value);
    localStorage.setItem("accent-color", value);
    setAccent(value);
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        title="Appearance"
        description="Customize how the ECT System looks on this device."
      />
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Theme</span>
        <div
          role="radiogroup"
          aria-label="Theme"
          className="bg-muted inline-flex w-full max-w-md rounded-md p-1"
        >
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const selected = current === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTheme(opt.value)}
                className={cn(
                  "inline-flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors",
                  "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                  selected
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon
                  className="size-3.5"
                  weight={selected ? "fill" : "regular"}
                />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-medium">Color</span>
          <span className="text-muted-foreground text-xs">
            Pick a color that tints the entire interface.
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Color theme"
          className="grid grid-cols-3 gap-2 sm:grid-cols-6"
        >
          {ACCENT_COLORS.map((c) => {
            const selected = accent === c.value;
            return (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={selected}
                aria-label={c.label}
                onClick={() => handleAccent(c.value)}
                className={cn(
                  "border-border flex flex-col items-center gap-1.5 rounded-md border p-2.5 transition-all",
                  "focus-visible:ring-ring focus-visible:ring-2 focus-visible:outline-none",
                  selected
                    ? "border-primary bg-primary/5 ring-primary/20 ring-1"
                    : "hover:bg-muted/50"
                )}
              >
                <span
                  className={cn(
                    "relative flex size-8 items-center justify-center rounded-full",
                    c.swatch
                  )}
                >
                  {selected && (
                    <CheckCircleIcon
                      weight="bold"
                      className="size-4 text-white"
                    />
                  )}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-medium",
                    selected ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {c.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ─────────────── Shared ─────────────── */

function SectionHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-muted-foreground text-xs leading-relaxed">
        {description}
      </p>
    </div>
  );
}

function getInitials(name: string, email: string): string {
  const trimmed = name.trim();
  if (trimmed) {
    const letters = trimmed
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0] ?? "")
      .join("");
    if (letters) return letters.toUpperCase();
  }
  return email[0]?.toUpperCase() ?? "?";
}
