"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/icons";

/** Textes déjà traduits par le serveur : le menu n'ajoute presque rien au téléchargement. */
type NavItem = { href: string; label: string };
type NavGroup = { label: string; icon: IconName; items: NavItem[] };

/** Entrée active : la plus précise (« /caisse/cloture » plutôt que « /caisse »). */
function activeHref(pathname: string, hrefs: readonly string[]): string | undefined {
  return hrefs
    .filter((h) => pathname === h || pathname.startsWith(`${h}/`))
    .sort((a, b) => b.length - a.length)[0];
}

export function SideLinks({ groups }: { groups: NavGroup[] }) {
  const active = activeHref(
    usePathname(),
    groups.flatMap((g) => g.items.map((i) => i.href)),
  );
  return groups.map((g) => (
    <details key={g.label} open={g.items.some((i) => i.href === active) || undefined}>
      <summary className="text-ink-soft hover:bg-subtle flex h-[42px] cursor-pointer list-none items-center gap-3 rounded-lg px-3 text-[15px] font-semibold">
        <Icon name={g.icon} size={18} />
        {g.label}
      </summary>
      <ul className="flex flex-col gap-0.5 pb-1 pl-5">
        {g.items.map((i) => (
          <li key={i.href}>
            <Link
              href={i.href}
              prefetch={false}
              aria-current={i.href === active ? "page" : undefined}
              className={`flex min-h-9 items-center rounded-lg px-3 text-sm ${i.href === active ? "bg-brand-soft text-brand font-semibold" : "text-ink-soft hover:bg-subtle font-medium"}`}
            >
              {i.label}
            </Link>
          </li>
        ))}
      </ul>
    </details>
  ));
}

export function BottomLinks({ items }: { items: (NavItem & { icon: IconName })[] }) {
  const active = activeHref(
    usePathname(),
    items.map((i) => i.href),
  );
  return items.map((i) => (
    <Link
      key={i.href}
      href={i.href}
      prefetch={false}
      aria-current={i.href === active ? "page" : undefined}
      className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs ${i.href === active ? "text-brand font-semibold" : "text-muted font-medium"}`}
    >
      <Icon name={i.icon} />
      {i.label}
    </Link>
  ));
}
