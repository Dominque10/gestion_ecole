import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@/i18n";
import { formatDateTime } from "@/lib/dates";
import {
  AUDIT_CATEGORY_NAMES,
  isAuditCategory,
  type AuditCategory,
} from "@/modules/audit/describe";
import { listJournal } from "@/modules/audit/journal";
import { requireAction } from "@/server/auth/session";

export const metadata: Metadata = { title: t("journal.title") };

type Props = Pick<PageProps<"/journal">, "searchParams">;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default function JournalPage({ searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-4xl lg:p-8">
      <h1 className="text-2xl font-bold lg:text-[28px]">{t("journal.title")}</h1>
      <p>{t("journal.intro")}</p>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

function href(category: AuditCategory | undefined, page = 1) {
  const query = new URLSearchParams();
  if (category) query.set("theme", category);
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `/journal?${text}` : "/journal";
}

async function Content({ searchParams }: Props) {
  const { principal } = await requireAction("audit:read");
  const query = await searchParams;
  const theme = first(query.theme);
  const category = isAuditCategory(theme) ? theme : undefined;
  const requested = Number.parseInt(first(query.page) ?? "1", 10);
  const { entries, page, hasMore } = await listJournal(principal, {
    category,
    page: Number.isFinite(requested) ? requested : 1,
  });

  const filters: { key: string; label: string; target?: AuditCategory }[] = [
    { key: "all", label: t("journal.all") },
    ...AUDIT_CATEGORY_NAMES.map((c) => ({
      key: c,
      label: t(`journal.categories.${c}`),
      target: c,
    })),
  ];
  return (
    <>
      <nav aria-label={t("journal.filter")} className="flex flex-wrap gap-2">
        {filters.map((f) => {
          const current = f.target === category;
          return (
            <Link
              key={f.key}
              href={href(f.target)}
              aria-current={current ? "page" : undefined}
              className={`flex min-h-11 items-center rounded-full border px-4 ${
                current ? "bg-brand border-brand text-white" : "border-line bg-white"
              }`}
            >
              {f.label}
            </Link>
          );
        })}
      </nav>
      {entries.length === 0 ? (
        <p>{t("journal.empty")}</p>
      ) : (
        <ul className="divide-line border-line flex flex-col divide-y rounded-md border bg-white">
          {entries.map((e) => (
            <li key={e.id} className="flex flex-col gap-1 p-3 text-sm">
              <span className="text-muted">
                {formatDateTime(e.createdAt)} — {e.actor ?? t("journal.system")}
                {e.actorIsSupport && ` (${t("journal.supportTag")})`}
              </span>
              <span className="font-medium">
                {e.label}
                {e.subject && ` — ${e.subject}`}
              </span>
              {e.details.length > 0 && <span>{e.details.join(" · ")}</span>}
            </li>
          ))}
        </ul>
      )}
      {(page > 1 || hasMore) && (
        <nav className="flex items-center justify-between gap-3">
          {page > 1 ? (
            <Link href={href(category, page - 1)} className="text-brand underline">
              {t("journal.newer")}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted text-sm">{t("journal.pageN", { n: page })}</span>
          {hasMore ? (
            <Link href={href(category, page + 1)} className="text-brand underline">
              {t("journal.older")}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
