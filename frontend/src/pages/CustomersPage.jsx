import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import CustomerForm from "@/components/CustomerForm";
import CustomerList from "@/components/CustomerList";
import ErrorBanner from "@/components/ErrorBanner";
import { createCustomer, deleteCustomer, updateCustomer } from "@/api/customerApi";
import { useCustomers } from "@/hooks/useCustomers";
import { useProjects } from "@/hooks/useProjects";
import { GENERAL_ERROR, formErrorsFrom } from "@/lib/formErrors";
import { removeItem } from "@/lib/removeItem";

/**
 * Seite "Kunden" (US-05 bis US-09).
 *
 * Zeigt die Kundenliste oder das Formular zum Erfassen bzw. Bearbeiten.
 * Nach jeder Änderung lädt sie die Liste neu, nach dem Speichern auch die Projekte.
 * Die Stoppuhr zeigt sie auf jeder Seite mit dem Namen des Kunden.
 */
function CustomersPage() {
  const { customers, isLoading, error: loadError, reload } = useCustomers();
  const { reload: reloadProjects } = useProjects();
  // null: Liste. { customer: undefined }: Kunde erfassen. { customer }: diesen Kunden bearbeiten.
  const [form, setForm] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  function openCreateForm() {
    setDeleteError(null);
    setForm({ customer: undefined });
  }

  function openEditForm(customer) {
    setDeleteError(null);
    setForm({ customer });
  }

  function closeForm() {
    setForm(null);
  }

  async function handleSaved() {
    setForm(null);
    await Promise.all([reload(), reloadProjects()]);
  }

  async function handleDelete(customer) {
    setDeleteError(null);
    setIsDeleting(true);
    // removeItem lädt die Liste neu, bevor es zurückkommt. Erst dann sind die Knöpfe wieder frei.
    const { error } = await removeItem({ item: customer, remove: deleteCustomer, reload });
    setDeleteError(error);
    setIsDeleting(false);
  }

  return (
    <section>
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold">Kunden</h2>
        {form === null && (
          <Button onClick={openCreateForm}>
            <Plus aria-hidden="true" data-icon="inline-start" />
            Kunde erfassen
          </Button>
        )}
      </div>

      <ErrorBanner message={deleteError} onClose={() => setDeleteError(null)} />

      <CustomersContent
        form={form}
        customers={customers}
        isLoading={isLoading}
        loadError={loadError}
        isDeleting={isDeleting}
        onEdit={openEditForm}
        onDelete={handleDelete}
        onSaved={handleSaved}
        onCancel={closeForm}
        onReload={reload}
      />
    </section>
  );
}

/** Inhalt unter dem Titel: Formular, Ladeanzeige, Fehler beim Laden oder die Liste. */
export function CustomersContent({ form, customers, isLoading, loadError, isDeleting, onEdit, onDelete, onSaved, onCancel, onReload }) {
  if (form !== null) {
    return (
      <CustomerForm
        key={formKey(form.customer)}
        customer={form.customer}
        onSubmit={submitFor(form.customer)}
        onSaved={onSaved}
        onCancel={onCancel}
      />
    );
  }

  if (isLoading) {
    return (
      <p role="status" className="text-muted-foreground">
        Kunden werden geladen ...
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

  return <CustomerList customers={customers} onEdit={onEdit} onDelete={onDelete} disabled={isDeleting} />;
}

/** Erfassen ruft POST auf, Bearbeiten PUT mit der ID des Kunden. */
function submitFor(customer) {
  if (customer === undefined) {
    return createCustomer;
  }
  return (values) => updateCustomer(customer.id, values);
}

/** Ein eigener Schlüssel je Kunde setzt das Formular beim Wechsel zurück. */
function formKey(customer) {
  if (customer === undefined) {
    return "new";
  }
  return `edit-${customer.id}`;
}

export default CustomersPage;
