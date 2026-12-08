import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { closeProject, createProject, getProjectCustomers, getProjects, updateProject } from "../api/projects";

const EMPTY_FORM = { name: "", description: "", targetHours: "", customerId: "" };
const FIELD_CLASS = "rounded border bg-background p-2";

function ProjectFields({ form, setForm, editing, customers, busy }) {
  const field = (name) => ({
    value: form[name],
    onChange: (event) => setForm({ ...form, [name]: event.target.value }),
  });

  return (
    <fieldset disabled={busy} className="grid gap-2">
      <label className="grid gap-1">Kunde
        <select className={FIELD_CLASS} disabled={editing} {...field("customerId")}>
          <option value="">Bitte auswählen</option>
          {customers.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="grid gap-1">Name
        <input className={FIELD_CLASS} {...field("name")} />
      </label>
      <label className="grid gap-1">Auftragsbeschreibung (optional)
        <textarea className={FIELD_CLASS} {...field("description")} />
      </label>
      <label className="grid gap-1">Zielstunden
        <input className={FIELD_CLASS} inputMode="decimal" {...field("targetHours")} />
      </label>
    </fieldset>
  );
}

function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [closingId, setClosingId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getProjects(), getProjectCustomers()]).then(([nextProjects, nextCustomers]) => {
      if (!cancelled) {
        setProjects(nextProjects);
        setCustomers(nextCustomers);
      }
    }).catch((cause) => { if (!cancelled) setError(cause.message); });
    return () => { cancelled = true; };
  }, []);

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  function replaceProject(updated) {
    setProjects((previous) => previous.some(({ id }) => id === updated.id)
      ? previous.map((item) => item.id === updated.id ? updated : item)
      : [...previous, updated]);
  }

  function edit(project) {
    setError("");
    setEditingId(project.id);
    setForm({ name: project.name, description: project.description,
      targetHours: String(project.targetHours), customerId: String(project.customerId) });
  }

  async function submit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const fields = { name: form.name, description: form.description, targetHours: Number(form.targetHours) };
      const saved = editingId === null
        ? await createProject({ ...fields, customerId: Number(form.customerId) })
        : await updateProject(editingId, fields);
      replaceProject(saved);
      resetForm();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirmClose() {
    setError("");
    setBusy(true);
    try {
      replaceProject(await closeProject(closingId));
      if (editingId === closingId) resetForm();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setClosingId(null);
      setBusy(false);
    }
  }

  return (
    <section className="grid max-w-2xl gap-4">
      <h2 className="text-2xl font-semibold">Projekte</h2>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      <form onSubmit={submit} className="grid gap-2 rounded border p-4">
        <h3 className="font-semibold">{editingId === null ? "Projekt anlegen" : "Projekt bearbeiten"}</h3>
        <ProjectFields form={form} setForm={setForm} editing={editingId !== null} customers={customers} busy={busy} />
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>Speichern</Button>
          {editingId !== null && <Button type="button" variant="outline" disabled={busy} onClick={resetForm}>Abbrechen</Button>}
        </div>
      </form>
      <ul className="grid gap-2">
        {projects.map((project) => (
          <li key={project.id} className="grid gap-2 rounded border p-4">
            <h3 className="font-semibold">{project.name}</h3>
            <p>{customers.find(({ id }) => id === project.customerId)?.name} · {project.targetHours} Zielstunden · {project.status === "CLOSED" ? "abgeschlossen" : "aktiv"}</p>
            {project.description && <p className="whitespace-pre-wrap">{project.description}</p>}
            {project.status !== "CLOSED" && <div className="flex gap-2">
              <Button variant="outline" disabled={busy} onClick={() => edit(project)}>Bearbeiten</Button>
              <Button variant="outline" disabled={busy} onClick={() => setClosingId(project.id)}>Abschliessen</Button>
            </div>}
            {closingId === project.id && <div className="flex flex-wrap items-center gap-2">
              <span>Projekt endgültig abschliessen?</span>
              <Button disabled={busy} onClick={confirmClose}>Bestätigen</Button>
              <Button variant="outline" disabled={busy} onClick={() => setClosingId(null)}>Abbrechen</Button>
            </div>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default ProjectsPage;
