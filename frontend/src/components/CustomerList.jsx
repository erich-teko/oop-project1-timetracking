import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import DeleteCustomerDialog from "@/components/DeleteCustomerDialog";

const EMPTY_MESSAGE = "Noch keine Kunden erfasst";

/**
 * Kundenliste (US-08) mit Anzeigename, Ort und Anzahl Projekte (AK-08.1).
 *
 * Die Reihenfolge kommt sortiert vom Backend (AK-08.2). Die Liste übernimmt sie unverändert.
 * Ohne Kunden erscheint "Noch keine Kunden erfasst" (AK-08.3).
 *
 * @param {{
 *   customers: Array<{ id: number, displayName: string, city: string, projectCount: number }>,
 *   onEdit: (customer: object) => void,
 *   onDelete: (customer: object) => void,
 *   disabled?: boolean,
 * }} props disabled sperrt die Knöpfe, solange eine Anfrage läuft
 */
function CustomerList({ customers, onEdit, onDelete, disabled = false }) {
  if (customers.length === 0) {
    return <p className="text-muted-foreground">{EMPTY_MESSAGE}</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Ort</TableHead>
          <TableHead className="text-right">Projekte</TableHead>
          <TableHead className="text-right">Aktionen</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {customers.map((customer) => (
          <TableRow key={customer.id}>
            <TableCell className="font-medium">{customer.displayName}</TableCell>
            <TableCell>{customer.city}</TableCell>
            <TableCell className="text-right">{customer.projectCount}</TableCell>
            <TableCell>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={disabled}
                  aria-label={`${customer.displayName} bearbeiten`}
                  onClick={() => onEdit(customer)}
                >
                  <Pencil aria-hidden="true" data-icon="inline-start" />
                  Bearbeiten
                </Button>
                <DeleteCustomerDialog customer={customer} onConfirm={onDelete} disabled={disabled} />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default CustomerList;
