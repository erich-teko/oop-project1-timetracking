import AuthScreen from "./components/AuthScreen";
import MainLayout from "./components/MainLayout";
import { useSession } from "./hooks/useSession";

/**
 * Zeigt je nach Sitzung die Anmeldung oder die Startseite.
 *
 * Es gibt keinen Router. Jede Adresse lädt diese App. Ohne Sitzung erscheint
 * deshalb immer die Anmeldeseite, auch für die Adresse einer geschützten Seite (AK-03.2).
 */
function App() {
  const { user, isLoading, error, signIn, signOut } = useSession();

  let content = <MainLayout onLogout={signOut} />;
  if (isLoading) {
    content = (
      <p role="status" className="text-muted-foreground">
        Wird geladen ...
      </p>
    );
  } else if (!user) {
    content = <AuthScreen sessionError={error} onSignIn={signIn} />;
  }

  return <main className="min-h-screen bg-background p-8">{content}</main>;
}

export default App;