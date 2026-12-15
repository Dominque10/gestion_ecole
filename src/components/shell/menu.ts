import type { MessageKey } from "@/i18n";
import type { IconName } from "@/components/icons";
import { canBrowseStudents } from "@/modules/students/students";
import { can, type Action, type Principal } from "@/server/auth/permissions";

type MenuItem = {
  href: string;
  label: MessageKey;
  action: Action;
  visible?: (p: Principal) => boolean;
};
type MenuGroup = { label: MessageKey; icon: IconName; items: MenuItem[] };

const students = (href: string, label: MessageKey): MenuItem => ({
  href,
  label,
  action: "students:read",
  visible: canBrowseStudents,
});
const settings = (href: string, label: MessageKey): MenuItem => ({
  href: `/parametres/${href}`,
  label,
  action: "settings:read",
});

/** Menu du personnel, affiché selon les droits (le serveur revérifie sur chaque page). */
const MENU: readonly MenuGroup[] = [
  {
    label: "menu.overview",
    icon: "dashboard",
    items: [
      { href: "/tableau-de-bord", label: "nav.dashboard", action: "dashboard:finance" },
      { href: "/parent", label: "nav.parentSpace", action: "parent:view" },
      { href: "/plateforme/ecoles", label: "nav.schools", action: "school:create" },
      { href: "/journal", label: "nav.journal", action: "audit:read" },
    ],
  },
  {
    label: "menu.students",
    icon: "students",
    items: [
      students("/eleves", "nav.students"),
      students("/inscriptions", "nav.enrollments"),
      students("/listes", "nav.lists"),
      students("/exports", "nav.exports"),
    ],
  },
  {
    label: "menu.cash",
    icon: "cash",
    items: [
      { href: "/caisse", label: "nav.cash", action: "payments:collect" },
      { href: "/caisse/cloture", label: "nav.closure", action: "cash:close" },
      { href: "/impayes", label: "nav.arrears", action: "dashboard:finance" },
      {
        href: "/caisse/annulations",
        label: "nav.cancellations",
        action: "payments:cancel:approve",
      },
      { href: "/caisse/clotures", label: "nav.closures", action: "cash:reopen" },
    ],
  },
  {
    label: "menu.teaching",
    icon: "document",
    items: [
      { href: "/notes", label: "nav.grades", action: "grades:write" },
      { href: "/appel", label: "nav.rollCall", action: "attendance:write" },
      { href: "/absences", label: "nav.absences", action: "attendance:justify" },
      { href: "/annonces", label: "nav.announcements", action: "announcements:send" },
    ],
  },
  {
    label: "menu.settings",
    icon: "settings",
    items: [
      { href: "/parametres/demarrage", label: "nav.setup", action: "settings:write" },
      settings("ecole", "nav.schoolProfile"),
      settings("annees", "nav.years"),
      settings("niveaux", "nav.levels"),
      settings("matieres", "nav.subjects"),
      settings("coefficients", "nav.coefficients"),
      settings("calcul", "nav.gradingRules"),
      settings("classes", "nav.classes"),
      settings("creneaux", "nav.timeSlots"),
      settings("frais", "nav.fees"),
      {
        href: "/parametres/notifications",
        label: "nav.notifications",
        action: "notifications:templates",
      },
      { href: "/parametres/personnel", label: "nav.staff", action: "staff:manage" },
      { href: "/parametres/support", label: "nav.support", action: "support:grant" },
    ],
  },
];

export function menuFor(principal: Principal): MenuGroup[] {
  return MENU.map((g) => ({
    ...g,
    items: g.items.filter((i) => can(principal, i.action) && (i.visible?.(principal) ?? true)),
  })).filter((g) => g.items.length > 0);
}

const SHORTCUTS: { href: string; label: MessageKey; icon: IconName }[] = [
  { href: "/tableau-de-bord", label: "menu.shortDashboard", icon: "dashboard" },
  { href: "/eleves", label: "nav.students", icon: "students" },
  { href: "/caisse", label: "nav.cash", icon: "cash" },
  { href: "/notes", label: "nav.grades", icon: "document" },
  { href: "/appel", label: "nav.rollCall", icon: "check" },
];

/** Barre du bas sur téléphone : quatre raccourcis au plus, en plus de l'accueil (tout le menu). */
export function shortcutsFor(principal: Principal) {
  const allowed = new Set(menuFor(principal).flatMap((g) => g.items.map((i) => i.href)));
  return SHORTCUTS.filter((s) => allowed.has(s.href)).slice(0, 4);
}
