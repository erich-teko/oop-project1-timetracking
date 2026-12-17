import { API_STATUS, useApiStatus } from "@/hooks/useApiStatus";
import { cn } from "@/lib/utils";

const DISPLAY = {
  [API_STATUS.CHECKING]: {
    label: "Wird geprüft ...",
    dotClassName: "bg-muted-foreground",
  },
  [API_STATUS.ONLINE]: {
    label: "Online",
    dotClassName: "bg-green-500 shadow-[0_0_6px_1px] shadow-green-500/70",
  },
  [API_STATUS.OFFLINE]: {
    label: "Offline",
    dotClassName: "bg-red-500 shadow-[0_0_6px_1px] shadow-red-500/70",
  },
};

/** Leuchtpunkt mit Text: Ist die API erreichbar? Reine Anzeige, die Prüfung läuft automatisch. */
function ApiStatus() {
  const { label, dotClassName } = DISPLAY[useApiStatus()];

  return (
    <p
      role="status"
      title="Verbindung zur API"
      className="inline-flex h-8 items-center gap-2 rounded-full border border-border bg-muted/40 px-3 text-sm font-medium text-muted-foreground"
    >
      <span aria-hidden="true" className={cn("size-2 rounded-full", dotClassName)} />
      {label}
    </p>
  );
}

export default ApiStatus;
