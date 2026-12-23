import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import ProjectForm from "@/components/ProjectForm";
import ProjectList from "@/components/ProjectList";
import ErrorBanner from "@/components/ErrorBanner";
import { closeProject, createProject, updateProject } from "@/api/projectApi.js";
import { useProjects } from "@/hooks/useProjects.js";
import { useRunningEntry } from "@/hooks/useRunningEntry";
import { GENERAL_ERROR, formErrorsFrom } from "@/lib/formErrors.js";

/**
 * Projektseite mit Budgetübersicht (US-10 bis US-13).
 *
 * Zeigt die Projektliste oder das Formular zum Erfassen beziehungsweise Bearbeiten.
 * Nach jeder Änderung lädt sie die Liste neu, nach dem Speichern auch die Stoppuhr mit dem Projektnamen.
 */
function ProjectsPage() {
  const { projects, customers, isLoading, error: loadError, reload } = useProjects();
  const { reload: reloadRunning } = useRunningEntry();
  const [form, setForm] = useState(null);
  const [closeError, setCloseError] = useState(null);
  const [isClosing, setIsClosing] = useState(false);

  function openCreateForm() {
    setCloseError(null);
    setForm({ project: undefined });
  }

  function openEditForm(project) {
    setCloseError(null);
    setForm({ project });
  }

  function closeForm() {
    setForm(null);
  }

  async function handleSaved() {
    setForm(null);
    await Promise.all([reload(), reloadRunning()]);
  }

  async function handleClose(project) {
    setCloseError(null);
    setIsClosing(true);
    try {
      await closeProject(project.id);
      await reload();
    } catch (error) {
      setCloseError(formErrorsFrom(error, [])[GENERAL_ERROR]);
    } finally {
      setIsClosing(false);
    }
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold">Projekte</h2>
        {form === null && (
          <Button onClick={openCreateForm}>
            <Plus aria-hidden="true" data-icon="inline-start" />
            Projekt erfassen
          </Button>
        )}
      </div>

      <ErrorBanner message={closeError} onClose={() => setCloseError(null)} />

      <ProjectsContent
        form={form}
        projects={projects}
        customers={customers}
        isLoading={isLoading}
        loadError={loadError}
        isClosing={isClosing}
        onEdit={openEditForm}
        onClose={handleClose}
        onSaved={handleSaved}
        onCancel={closeForm}
        onReload={reload}
        onSubmit={submitFor(form?.project)}
      />
    </section>
  );
}

/**
 * Inhalt unter dem Titel: Formular, Ladeanzeige, Fehler beim Laden oder die Liste.
 */
export function ProjectsContent({
  form,
  projects,
  customers,
  isLoading,
  loadError,
  isClosing,
  onEdit,
  onClose,
  onSaved,
  onCancel,
  onReload,
  onSubmit,
}) {
  if (form !== null) {
    const project = form.project;
    const customer = customers.find(({ id }) => id === project?.customerId);

    return (
      <ProjectForm
        key={formKey(project)}
        project={project}
        customers={customers}
        customerName={customer?.displayName}
        onSubmit={onSubmit}
        onSaved={onSaved}
        onCancel={onCancel}
      />
    );
  }

  if (isLoading) {
    return (
      <p role="status" className="text-muted-foreground">
        Projekte werden geladen ...
      </p>
    );
  }

  if (loadError) {
    return (
      <div role="alert" className="flex items-center justify-between gap-4 rounded-md border border-destructive/50 bg-destructive/10 p-4 text-destructive">
        <p>{formErrorsFrom(loadError, [])[GENERAL_ERROR]}</p>
        <Button variant="outline" onClick={() => onReload()}>
          Erneut laden
        </Button>
      </div>
    );
  }

  return (
    <ProjectList
      projects={projects}
      customers={customers}
      onEdit={onEdit}
      onClose={onClose}
      disabled={isClosing}
    />
  );
}

function submitFor(project) {
  if (project === undefined) {
    return createProject;
  }
  return (values) => updateProject(project.id, values);
}

function formKey(project) {
  if (project === undefined) {
    return "new";
  }
  return `edit-${project.id}`;
}

export default ProjectsPage;
