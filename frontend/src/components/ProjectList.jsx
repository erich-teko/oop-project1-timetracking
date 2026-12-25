import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import CloseProjectDialog from "@/components/CloseProjectDialog";
import { formatDuration } from "@/lib/timeFormat.js";

const EMPTY_MESSAGE = "Noch keine Projekte erfasst";
const NO_MATCH_MESSAGE = "Keine Projekte mit diesem Status";
const STATUS_FILTERS = [
  { value: "ALL", label: "Alle Projekte" },
  { value: "ACTIVE", label: "Aktive Projekte" },
  { value: "CLOSED", label: "Abgeschlossene Projekte" },
];

/**
 * Projektübersicht mit Statusfilter und Budget aus der API (US-10 bis US-13).
 *
 * Abgeschlossene Projekte bieten weder Bearbeiten noch erneutes Öffnen an (AK-11.2, AK-12.4).
 *
 * @param {{
 *   projects: Array<object>,
 *   customers: Array<{ id: number, displayName: string }>,
 *   onEdit: (project: object) => void,
 *   onClose: (project: object) => Promise<void> | void,
 *   disabled?: boolean,
 * }} props
 */
function ProjectList({ projects, customers, onEdit, onClose, disabled = false }) {
  const [statusFilter, setStatusFilter] = useState("ALL");
  const customersById = new Map(customers.map((customer) => [customer.id, customer]));
  const visibleProjects = projects.filter((project) => (
    statusFilter === "ALL" || project.status === statusFilter
  ));

  if (projects.length === 0) {
    return <p className="text-muted-foreground">{EMPTY_MESSAGE}</p>;
  }

  return (
    <div className="grid gap-3">
      <div className="grid w-full max-w-xs gap-1.5">
        <Label htmlFor="project-status-filter">Status</Label>
        <select
          id="project-status-filter"
          className="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          {STATUS_FILTERS.map((filter) => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </select>
      </div>
      {visibleProjects.length === 0 ? (
        <p className="text-muted-foreground">{NO_MATCH_MESSAGE}</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Projekt</TableHead>
              <TableHead>Kunde</TableHead>
              <TableHead className="text-right">Ist-Zeit (h:mm)</TableHead>
              <TableHead className="text-right">Zielstunden</TableHead>
              <TableHead className="text-right">Budgetverbrauch</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visibleProjects.map((project) => (
              <TableRow key={project.id}>
                <TableCell className="whitespace-normal">
                  <details className="min-w-40 max-w-md">
                    <summary
                      className="cursor-pointer rounded-sm font-medium focus-visible:outline-2 focus-visible:outline-ring"
                      aria-label={`${project.name} – Auftragsbeschreibung anzeigen`}
                    >
                      {project.name}
                    </summary>
                    <p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">
                      {project.description || "Keine Auftragsbeschreibung erfasst."}
                    </p>
                  </details>
                </TableCell>
                <TableCell>{customersById.get(project.customerId)?.displayName}</TableCell>
                <TableCell className="text-right tabular-nums">{formatDuration(project.actualMinutes)}</TableCell>
                <TableCell className="text-right">{project.targetHours}</TableCell>
                <TableCell className="text-right tabular-nums">
                  <span className={project.isOverBudget ? "font-semibold text-destructive" : undefined}>
                    {`${project.budgetPercent} %`}
                    {project.isOverBudget && <span className="block text-xs">Budget überschritten</span>}
                  </span>
                </TableCell>
                <TableCell>{project.status === "CLOSED" ? "Abgeschlossen" : "Aktiv"}</TableCell>
                <TableCell>
                  {project.status === "ACTIVE" && (
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        aria-label={`${project.name} bearbeiten`}
                        onClick={() => onEdit(project)}
                      >
                        <Pencil aria-hidden="true" data-icon="inline-start" />
                        Bearbeiten
                      </Button>
                      <CloseProjectDialog
                        project={project}
                        onConfirm={onClose}
                        disabled={disabled}
                      />
                    </div>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

export default ProjectList;
