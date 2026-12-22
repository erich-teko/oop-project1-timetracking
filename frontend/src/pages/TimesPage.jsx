import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import DayList from "@/components/DayList";
import ErrorBanner from "@/components/ErrorBanner";
import TimeEntryForm from "@/components/TimeEntryForm";
import { createTimeEntry, deleteTimeEntry, updateTimeEntry } from "@/api/timeEntryApi";
import { useDayList } from "@/hooks/useDayList";
import { useOpenEntryReminder } from "@/hooks/useOpenEntryReminder";
import { useProjects } from "@/hooks/useProjects";
import { GENERAL_ERROR, formErrorsFrom } from "@/lib/formErrors";
import { removeItem } from "@/lib/removeItem";
import { projectOptions } from "@/lib/timeEntryFormRules";
import { formatDate } from "@/lib/timeFormat";

/**
 * Seite "Zeiten" mit der Tagesliste (US-23) und dem Formular zum Erfassen und Bearbeiten (US-16, US-17).
 * In der Liste lässt sich eine Zeit nach einer Rückfrage löschen (US-18).
 *
 * Sie beginnt mit dem heutigen Tag. Welcher Tag das ist, bestimmt das Backend (FR-26).
 * Mit "Vorheriger Tag" und "Nächster Tag" blättert sie (AK-23.5).
 * Die Nachbartage liefert das Backend mit. Das Frontend rechnet nicht mit Daten.
 * Nach jeder Änderung lädt sie die Tagesliste und den Hinweis auf eine offene Zeit neu (AK-19.3).
 *
 * @param {{
 *   initialForm?: { entry: import("@/api/timeEntryApi").DayListEntry, date: string },
 * }} props initialForm öffnet die Seite direkt mit diesem Eintrag im Formular (AK-19.2)
 */
function TimesPage({ initialForm }) {
  // undefined: heute. Sonst der gewählte Tag im Format JJJJ-MM-TT.
  const [date, setDate] = useState(initialForm?.date);
  // null: Liste. { entry: undefined }: Zeit erfassen. { entry }: diese Zeit bearbeiten.
  // date ist der Tag der Liste beim Öffnen. So bleibt das Formular gleich, auch wenn die Liste neu lädt.
  const [form, setForm] = useState(initialForm ?? null);
  const [deleteError, setDeleteError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const { dayList, isLoading, error, reload } = useDayList(date);
  const { reload: reloadReminder } = useOpenEntryReminder();

  function openForm(entry) {
    setDeleteError(null);
    setForm({ entry, date: dayList.date });
  }

  function closeForm() {
    setForm(null);
  }

  function showDay(isoDate) {
    setDeleteError(null);
    setDate(isoDate);
  }

  function reloadAll() {
    return Promise.all([reload(), reloadReminder()]);
  }

  /** Zeigt nach dem Speichern den Tag des Beginns. Dort steht der Eintrag (AK-16.1). */
  async function handleSaved({ entry }) {
    setForm(null);
    setDate(entry.startDate);
    await reloadAll();
  }

  async function handleDelete(entry) {
    setDeleteError(null);
    setIsDeleting(true);
    // removeItem lädt neu, bevor es zurückkommt. Erst dann sind die Knöpfe wieder frei.
    const { error: removeError } = await removeItem({ item: entry, remove: deleteTimeEntry, reload: reloadAll });
    setDeleteError(removeError);
    setIsDeleting(false);
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold">Zeiten</h2>
        {form === null && (
          <>
            <DayNavigation dayList={dayList} onSelect={showDay} disabled={isLoading || isDeleting} />
            <Button disabled={dayList === undefined || isDeleting} onClick={() => openForm(undefined)}>
              <Plus aria-hidden="true" data-icon="inline-start" />
              Zeit erfassen
            </Button>
          </>
        )}
      </div>

      <ErrorBanner message={deleteError} onClose={() => setDeleteError(null)} />

      {form !== null && <TimeEntryFormLoader form={form} onSaved={handleSaved} onCancel={closeForm} />}
      {form === null && (
        <TimesContent
          dayList={dayList}
          isLoading={isLoading}
          loadError={error}
          onReload={reload}
          onEdit={openForm}
          onDelete={handleDelete}
          isDeleting={isDeleting}
        />
      )}
    </section>
  );
}

/** Lädt die Projekte für die Auswahl und zeigt danach das Formular. */
function TimeEntryFormLoader({ form, onSaved, onCancel }) {
  const { projects, customers, isLoading, error, reload } = useProjects();

  if (isLoading) {
    return <LoadingText>Projekte werden geladen ...</LoadingText>;
  }

  // Scheitert nur das Neuladen im Hintergrund, bleibt das Formular mit den Eingaben stehen.
  if (error && projects.length === 0) {
    return <LoadErrorBox error={error} onReload={reload} />;
  }

  return (
    <TimeEntryForm
      entry={form.entry}
      date={form.date}
      projects={projectOptions(projects, customers)}
      onSubmit={submitFor(form.entry)}
      onSaved={onSaved}
      onCancel={onCancel}
    />
  );
}

/** Erfassen ruft POST auf, Bearbeiten PUT mit der ID des Eintrags. */
function submitFor(entry) {
  if (entry === undefined) {
    return createTimeEntry;
  }
  return (values, confirmedFingerprint) => updateTimeEntry(entry.id, values, confirmedFingerprint);
}

/**
 * Angezeigter Tag mit den Knöpfen zum Blättern (AK-23.5).
 * Solange noch kein Tag geladen ist oder ein Tag lädt, sind die Knöpfe gesperrt.
 *
 * @param {{
 *   dayList: import("@/api/timeEntryApi").DayList | undefined,
 *   onSelect: (date: string) => void,
 *   disabled: boolean,
 * }} props
 */
export function DayNavigation({ dayList, onSelect, disabled }) {
  const unavailable = disabled || dayList === undefined;

  let title = "";
  if (dayList !== undefined) {
    title = formatDate(dayList.date);
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        disabled={unavailable}
        onClick={() => onSelect(dayList.previousDate)}
      >
        <ChevronLeft aria-hidden="true" data-icon="inline-start" />
        Vorheriger Tag
      </Button>
      <h3 className="min-w-28 text-center font-medium" aria-live="polite">{title}</h3>
      <Button
        variant="outline"
        size="sm"
        disabled={unavailable}
        onClick={() => onSelect(dayList.nextDate)}
      >
        Nächster Tag
        <ChevronRight aria-hidden="true" data-icon="inline-end" />
      </Button>
    </div>
  );
}

/**
 * Inhalt unter dem Titel: Ladeanzeige, Fehler beim Laden oder die Tagesliste.
 * Beim Blättern zeigt SWR die bisherige Liste weiter. Die Ladeanzeige erscheint nur beim ersten Laden.
 * Solange gehören die Einträge noch zum vorherigen Tag. Darum sind ihre Knöpfe gesperrt.
 */
export function TimesContent({ dayList, isLoading, loadError, onReload, onEdit, onDelete, isDeleting }) {
  if (loadError) {
    return <LoadErrorBox error={loadError} onReload={onReload} />;
  }

  if (dayList === undefined) {
    if (isLoading) {
      return <LoadingText>Zeiten werden geladen ...</LoadingText>;
    }
    return null;
  }

  return <DayList dayList={dayList} onEdit={onEdit} onDelete={onDelete} disabled={isDeleting || isLoading} />;
}

function LoadingText({ children }) {
  return (
    <p role="status" className="text-muted-foreground">
      {children}
    </p>
  );
}

/** Meldung zu einem Fehler beim Laden mit "Erneut laden" (NFR-03). */
function LoadErrorBox({ error, onReload }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-md border border-destructive/50 bg-destructive/10 p-4 text-destructive">
      <p>{formErrorsFrom(error, [])[GENERAL_ERROR]}</p>
      <Button variant="outline" onClick={() => onReload()}>
        Erneut laden
      </Button>
    </div>
  );
}

export default TimesPage;
