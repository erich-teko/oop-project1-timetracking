import { Button } from "@/components/ui/button";
import { Wifi } from "lucide-react";
import useSWRMutation from "swr/mutation";
import ErrorBanner from "./ErrorBanner";
import { apiGet } from "../api/client";

function ApiConnectionTest() {
  const { trigger, error, isMutating, reset, data } = useSWRMutation(
    "/health",
    (path) => apiGet(path),
  );

  return (
    <div className="mb-6">
      <ErrorBanner
        message={error ? error.message : null}
        onClose={reset}
      />
      {data && !error && !isMutating && (
        <p role="status" className="mb-6 text-sm text-muted-foreground">
          API-Verbindung erfolgreich.
        </p>
      )}
      <Button
        variant="outline"
        disabled={isMutating}
        onClick={() => { void trigger().catch(() => {}); }}
      >
        <Wifi aria-hidden="true" data-icon="inline-start" />
        {isMutating ? "API wird geprüft ..." : "API-Verbindung testen"}
      </Button>
    </div>
  );
}

export default ApiConnectionTest;
