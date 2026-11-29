import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DownloadPdfButton } from "@/components/download-pdf-button";
import { ImageUploadForm } from "@/components/image-upload-form";
import { inputClass } from "@/components/styles";
import { t } from "@/i18n";
import { formatDateTime, formatDay, todayInBrazzaville } from "@/lib/dates";
import { formatXAF } from "@/lib/money";
import { listInvoices, optionalFees, type Invoice } from "@/modules/finance/invoices";
import { listPayments } from "@/modules/finance/payments";
import { RequestCancellationForm } from "@/app/caisse/cash-forms";
import { listLevels } from "@/modules/settings/levels";
import { listYears } from "@/modules/settings/years";
import {
  classOptions,
  listStudentEnrollments,
  type Enrollment,
} from "@/modules/students/enrollments";
import { DOCUMENT_KINDS, listStudentDocuments } from "@/modules/students/media";
import { getMedical } from "@/modules/students/medical";
import { getStudent, seesAllStudents } from "@/modules/students/students";
import { can, type Principal } from "@/server/auth/permissions";
import { requireAction } from "@/server/auth/session";
import { uploadDocumentAction, uploadPhotoAction } from "../actions";
import {
  AddMissingFeesButton,
  DiscountForm,
  OptionalFeeForm,
  ScholarshipForm,
} from "../invoice-forms";
import {
  AssignClassForm,
  DepartureForm,
  PreEnrollForm,
  ValidateEnrollmentButton,
} from "../enrollment-forms";
import {
  AddGuardianForm,
  DeleteDocumentButton,
  EditStudentForm,
  GuardianItem,
  MedicalForm,
} from "../student-forms";

export const metadata: Metadata = { title: t("students.title") };

type Props = Pick<PageProps<"/eleves/[id]">, "params" | "searchParams">;

export default function StudentPage({ params, searchParams }: Props) {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 p-5 lg:max-w-6xl lg:p-8">
      <Link href="/eleves" className="text-brand underline">
        {t("students.back")}
      </Link>
      <Suspense fallback={<p>{t("session.loading")}</p>}>
        <Content params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const asText = (v: string | null) => v ?? "";

async function Content({ params, searchParams }: Props) {
  const { principal } = await requireAction("students:read");
  const { id } = await params;
  const created = (await searchParams).cree;
  const student = await getStudent(principal, id);
  const canEdit = can(principal, "students:write");
  const canMedical = can(principal, "students:medical");
  const [documents, medical] = await Promise.all([
    listStudentDocuments(principal, id),
    canMedical ? getMedical(principal, id) : Promise.resolve(null),
  ]);
  const photoVersion = student.photoKey?.split("/").pop();

  const documentsSection = (
    <section id="documents" className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{t("students.documentsTitle")}</h2>
      {documents.length === 0 ? (
        <p className="text-muted">{t("students.noDocuments")}</p>
      ) : (
        <ul className="divide-line border-line flex flex-col divide-y rounded-md border bg-white px-4">
          {documents.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span>
                <span className="font-medium">{t(`students.documentKinds.${d.kind}`)}</span>
                {d.label && ` · ${d.label}`}
                <span className="text-muted block text-sm">
                  {formatDay(d.createdAt.toISOString().slice(0, 10))}
                </span>
              </span>
              <span className="flex gap-2">
                <a
                  href={`/api/v1/students/documents/${d.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="border-line-strong flex h-11 items-center rounded-md border bg-white px-3 text-sm font-medium"
                >
                  {t("students.view")}
                </a>
                {canEdit && <DeleteDocumentButton documentId={d.id} />}
              </span>
            </li>
          ))}
        </ul>
      )}
      {canEdit && (
        <ImageUploadForm
          action={uploadDocumentAction}
          id="student-document"
          chooseLabel={t("students.documentChoose")}
          submitLabel={t("students.documentUpload")}
          fields={{ studentId: student.id }}
          maxSide={1600}
          targetBytes={500 * 1024}
        >
          <label htmlFor="document-kind" className="font-medium">
            {t("students.documentKind")}
          </label>
          <select id="document-kind" name="kind" className={`${inputClass} bg-white`}>
            {DOCUMENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`students.documentKinds.${k}`)}
              </option>
            ))}
          </select>
          <label htmlFor="document-label" className="font-medium">
            {t("students.documentLabel")}
          </label>
          <input
            id="document-label"
            name="label"
            maxLength={80}
            aria-describedby="document-label-help"
            className={inputClass}
          />
          <p id="document-label-help" className="text-muted text-sm">
            {t("students.documentLabelHelp")}
          </p>
        </ImageUploadForm>
      )}
    </section>
  );

  return (
    <>
      <div className="border-line flex items-center gap-4 rounded-lg border bg-white p-4 lg:p-6">
        {photoVersion ? (
          // eslint-disable-next-line @next/next/no-img-element -- photo privée servie par l'API, déjà réduite
          <img
            src={`/api/v1/students/${student.id}/photo?v=${encodeURIComponent(photoVersion)}`}
            alt={t("students.photoTitle")}
            className="border-line size-20 shrink-0 rounded-md border bg-white object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="bg-brand-soft text-brand flex size-18 shrink-0 items-center justify-center rounded-full text-2xl font-bold"
          >
            {student.lastName[0]}
            {student.firstNames[0]}
          </span>
        )}
        <div>
          <h1 className="text-2xl font-bold lg:text-[28px]">
            {student.lastName} {student.firstNames}
          </h1>
          <p className="text-muted font-medium">
            {t("students.matricule", { matricule: student.matricule })}
          </p>
        </div>
      </div>
      {created && (
        <p role="status" className="bg-ok-soft text-ok rounded-md p-3">
          {created === "parent"
            ? t("students.createdExistingGuardian", { matricule: student.matricule })
            : t("students.created", { matricule: student.matricule })}
        </p>
      )}

      <nav
        aria-label={t("students.sections")}
        className="border-line flex gap-1 overflow-x-auto border-b"
      >
        {(
          [
            ["scolarite", "enrollments.title"],
            ["responsables", "students.guardiansTitle"],
            ["identite", "students.identityTitle"],
            ["documents", "students.documentsTitle"],
          ] as const
        ).map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            className="text-muted hover:text-brand flex h-11 shrink-0 items-center px-3 font-medium"
          >
            {t(label)}
          </a>
        ))}
      </nav>

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[2fr_1fr] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <EnrollmentSection principal={principal} studentId={student.id} />
          {documentsSection}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <section id="responsables" className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold">{t("students.guardiansTitle")}</h2>
            <ul className="divide-line border-line flex flex-col divide-y rounded-md border bg-white px-4">
              {student.guardians.map((g) => (
                <GuardianItem key={g.id} studentId={student.id} guardian={g} canEdit={canEdit} />
              ))}
            </ul>
            {canEdit && (
              <details className="bg-subtle rounded-md p-3">
                <summary className="min-h-11 cursor-pointer content-center font-medium">
                  {t("students.addGuardianTitle")}
                </summary>
                <div className="mt-3">
                  <AddGuardianForm studentId={student.id} />
                </div>
              </details>
            )}
          </section>

          <section
            id="identite"
            className="border-line flex flex-col gap-3 rounded-lg border bg-white p-4"
          >
            <h2 className="text-xl font-semibold">{t("students.identityTitle")}</h2>
            <EditStudentForm
              studentId={student.id}
              readOnly={!canEdit}
              initial={{
                lastName: student.lastName,
                firstNames: student.firstNames,
                sex: student.sex,
                birthDate: asText(student.birthDate),
                birthPlace: asText(student.birthPlace),
                nationality: asText(student.nationality),
                previousSchool: asText(student.previousSchool),
              }}
            />
          </section>

          {canEdit && (
            <section className="border-line flex flex-col gap-3 rounded-lg border bg-white p-4">
              <h2 className="text-xl font-semibold">{t("students.photoTitle")}</h2>
              {!photoVersion && <p className="text-muted">{t("students.noPhoto")}</p>}
              <ImageUploadForm
                action={uploadPhotoAction}
                id="student-photo"
                chooseLabel={t("students.photoChoose")}
                submitLabel={t("students.photoUpload")}
                fields={{ studentId: student.id }}
                maxSide={600}
                targetBytes={150 * 1024}
              />
            </section>
          )}

          {medical && (
            <section className="border-warn-line flex flex-col gap-3 rounded-md border bg-white p-4">
              <h2 className="text-xl font-semibold">{t("students.medicalTitle")}</h2>
              <MedicalForm
                studentId={student.id}
                initial={{
                  allergies: asText(medical.allergies),
                  treatments: asText(medical.treatments),
                  emergencyContactName: asText(medical.emergencyContactName),
                  emergencyContactPhone: asText(medical.emergencyContactPhone),
                  notes: asText(medical.notes),
                }}
              />
            </section>
          )}
        </div>
      </div>
    </>
  );
}

const STATUS_STYLE: Record<Enrollment["status"], string> = {
  pre_enrolled: "bg-warn-soft text-warn",
  enrolled: "bg-ok-soft text-ok",
  left: "bg-track text-ink-soft",
};

/** Scolarité de l'élève : une inscription par année, avec les actions possibles selon son état. */
async function EnrollmentSection({
  principal,
  studentId,
}: {
  principal: Principal;
  studentId: string;
}) {
  const canEdit = can(principal, "students:write");
  const canValidate = can(principal, "enrollments:validate");
  const rows = await listStudentEnrollments(principal, studentId);
  const [years, levels] = canEdit
    ? await Promise.all([listYears(principal), listLevels(principal)])
    : [[], []];
  const openYears = years.filter(
    (y) => y.status !== "archived" && !rows.some((r) => r.academicYearId === y.id),
  );
  const options = await Promise.all(
    rows.map((r) =>
      canEdit && r.status === "enrolled" && r.yearStatus !== "archived"
        ? classOptions(principal, r.academicYearId, r.levelId)
        : Promise.resolve(null),
    ),
  );

  return (
    <section id="scolarite" className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{t("enrollments.title")}</h2>
      {rows.length === 0 && <p className="text-muted">{t("enrollments.none")}</p>}
      {rows.map((r, i) => {
        const editable = canEdit && r.yearStatus !== "archived" && r.status !== "left";
        return (
          <article
            key={r.id}
            className="border-line flex flex-col gap-3 rounded-md border bg-white p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">
                {r.yearLabel} · {r.levelName}
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-sm font-medium ${STATUS_STYLE[r.status]}`}
              >
                {t(`enrollments.status.${r.status}`)}
              </span>
            </div>
            <p className="text-muted text-sm">
              {r.className
                ? t("enrollments.classLine", { classe: r.className })
                : t("enrollments.noClass")}
              {" · "}
              {t("enrollments.entry", { date: formatDay(r.entryDate) })}
              {r.validationMode === "manual" && ` · ${t("enrollments.validatedManual")}`}
              {r.validationMode === "payment" && ` · ${t("enrollments.validatedPayment")}`}
            </p>
            {r.status === "left" && r.exitReason && r.exitDate && (
              <p className="text-muted text-sm">
                {t("enrollments.exitLine", {
                  motif: t(`enrollments.exitReasons.${r.exitReason}`),
                  date: formatDay(r.exitDate),
                })}
                {r.exitNote && ` · ${r.exitNote}`}
              </p>
            )}
            {editable && r.status === "pre_enrolled" && canValidate && (
              <ValidateEnrollmentButton enrollmentId={r.id} />
            )}
            {editable && r.status === "enrolled" && options[i] && (
              <AssignClassForm
                enrollmentId={r.id}
                currentClassId={r.classId}
                options={options[i]}
              />
            )}
            {seesAllStudents(principal) && (
              <InvoicesBlock
                principal={principal}
                enrollmentId={r.id}
                editable={r.yearStatus !== "archived" && r.status !== "left"}
              />
            )}
            {canEdit && r.status === "enrolled" && (
              <DownloadPdfButton
                request={{ kind: "certificate", enrollmentId: r.id, type: "schooling" }}
                label={t("documents.certificateSchooling")}
                variant="secondary"
              />
            )}
            {canEdit && r.status === "left" && (
              <DownloadPdfButton
                request={{ kind: "certificate", enrollmentId: r.id, type: "radiation" }}
                label={t("documents.certificateRadiation")}
                variant="secondary"
              />
            )}
            {editable && <DepartureForm enrollmentId={r.id} today={todayInBrazzaville()} />}
          </article>
        );
      })}
      {canEdit && openYears.length > 0 && levels.length > 0 && (
        <PreEnrollForm
          studentId={studentId}
          years={openYears.map((y) => ({ id: y.id, label: y.label }))}
          levels={levels.map((l) => ({ id: l.id, label: l.name }))}
        />
      )}
    </section>
  );
}

const invoiceLabel = (i: Invoice) =>
  i.installmentCount > 1
    ? t("finance.installment", {
        frais: i.feeName,
        n: i.installmentNumber,
        total: i.installmentCount,
      })
    : t("finance.single", { frais: i.feeName });

/** État d'une échéance, comme dans les maquettes : payée, partielle, en retard, à venir. */
function InvoiceBadge({ invoice: i }: { invoice: Invoice }) {
  if (i.status !== "open") return null;
  const late = i.dueDate < todayInBrazzaville();
  const [key, style] =
    i.remaining <= 0
      ? (["paid", "bg-ok-soft text-ok"] as const)
      : late
        ? (["late", "bg-danger-soft text-danger"] as const)
        : i.paid > 0
          ? (["partial", "bg-warn-soft text-warn"] as const)
          : (["upcoming", "bg-fill text-ink-soft"] as const);
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${style}`}>
      {t(`finance.badges.${key}`)}
    </span>
  );
}

/** Échéances d'une inscription, avec les actions de la caisse et du directeur. */
async function InvoicesBlock({
  principal,
  enrollmentId,
  editable,
}: {
  principal: Principal;
  enrollmentId: string;
  editable: boolean;
}) {
  const [rows, paymentLines] = await Promise.all([
    listInvoices(principal, enrollmentId),
    listPayments(principal, enrollmentId),
  ]);
  const canRequestCancel = can(principal, "payments:cancel:request");
  const canManage = editable && can(principal, "invoices:manage");
  const canDiscount = editable && can(principal, "invoices:discount");
  const optional = canManage ? await optionalFees(principal, enrollmentId) : [];
  const open = rows.filter((r) => r.status === "open");
  const total = open.reduce((sum, r) => sum + r.remaining, 0);
  return (
    <div className="border-line flex flex-col gap-3 border-t pt-3">
      <h4 className="font-semibold">{t("finance.invoicesTitle")}</h4>
      {rows.length === 0 ? (
        <p className="text-muted text-sm">{t("finance.noInvoices")}</p>
      ) : (
        <>
          <ul className="divide-line flex flex-col divide-y text-sm">
            {rows.map((i) => (
              <li
                key={i.id}
                className={`flex flex-col gap-0.5 py-2 ${i.status === "cancelled" ? "text-muted" : ""}`}
              >
                <span className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">
                    {invoiceLabel(i)}
                    {!i.mandatory && ` · ${t("finance.optionalBadge")}`}
                  </span>
                  <span className="flex items-center gap-2">
                    <InvoiceBadge invoice={i} />
                    <span
                      className={`tabular-nums ${i.status === "cancelled" ? "line-through" : "font-semibold"}`}
                    >
                      {formatXAF(i.due)}
                    </span>
                  </span>
                </span>
                <span>{t("finance.dueBy", { date: formatDay(i.dueDate) })}</span>
                {i.status === "open" && i.paid > 0 && (
                  <span>
                    {t("finance.paidLine", { montant: formatXAF(i.paid) })} ·{" "}
                    {t("finance.remainingLine", { montant: formatXAF(i.remaining) })}
                  </span>
                )}
                {i.discountAmount > 0 && (
                  <span>
                    {t("finance.discount", {
                      montant: formatXAF(i.discountAmount),
                      motif: i.discountNote ?? "",
                    })}
                  </span>
                )}
                {i.status === "cancelled" && (
                  <span>{t("finance.cancelled", { motif: i.cancelReason ?? "" })}</span>
                )}
              </li>
            ))}
          </ul>
          <p className="font-semibold">
            {t("finance.totalRemaining", { montant: formatXAF(total) })}
          </p>
        </>
      )}
      <h4 className="font-semibold">{t("finance.paymentsTitle")}</h4>
      {paymentLines.length === 0 ? (
        <p className="text-muted text-sm">{t("finance.noPayments")}</p>
      ) : (
        <ul className="divide-line flex flex-col divide-y text-sm">
          {paymentLines.map((p) => (
            <li key={p.id} className="flex flex-col gap-1 py-2">
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {p.kind === "payment"
                    ? t("finance.paymentLine", {
                        date: formatDateTime(p.paidAt),
                        montant: formatXAF(p.amount),
                        mode: t(`finance.methods.${p.method}`),
                      })
                    : t("finance.reversalLine", {
                        date: formatDateTime(p.paidAt),
                        montant: formatXAF(p.amount),
                      })}
                </span>
                {p.reversed && (
                  <span className="bg-danger-soft text-danger rounded-full px-2.5 py-0.5 font-medium">
                    {t("finance.reversedBadge")}
                  </span>
                )}
                {p.pendingCancellation && (
                  <span className="bg-warn-soft text-warn rounded-full px-2.5 py-0.5 font-medium">
                    {t("finance.pendingBadge")}
                  </span>
                )}
              </span>
              {p.receiptNumber && (
                <Link href={`/caisse/recus/${p.id}`} className="text-brand underline">
                  {t("finance.receipt", { numero: p.receiptNumber })}
                </Link>
              )}
              {canRequestCancel &&
                editable &&
                p.kind === "payment" &&
                !p.reversed &&
                !p.pendingCancellation && <RequestCancellationForm paymentId={p.id} />}
            </li>
          ))}
        </ul>
      )}
      {canManage && <AddMissingFeesButton enrollmentId={enrollmentId} />}
      {canManage && optional.length > 0 && (
        <OptionalFeeForm enrollmentId={enrollmentId} fees={optional} />
      )}
      {canDiscount && open.some((r) => r.kind === "tuition") && (
        <ScholarshipForm enrollmentId={enrollmentId} />
      )}
      {canDiscount && open.length > 0 && (
        <DiscountForm
          enrollmentId={enrollmentId}
          invoices={open.map((i) => ({
            id: i.id,
            label: `${invoiceLabel(i)} — ${formatXAF(i.due)}`,
          }))}
        />
      )}
    </div>
  );
}
