import { useState } from "react";
import ApiStatus from "@/components/ApiStatus";
import ErrorBanner from "@/components/ErrorBanner";
import ThemeToggle from "@/components/ThemeToggle";
import LoginPage from "@/pages/LoginPage";
import RegisterPage from "@/pages/RegisterPage";

const LOGIN = "login";
const REGISTER = "register";

/**
 * Was eine Person ohne Sitzung sieht: zuerst die Anmeldeseite (AK-03.1, AK-03.2),
 * auf Wunsch die Registrierung.
 *
 * @param {{ sessionError?: Error, onSignIn: (user: object) => void }} props
 *   sessionError: Fehler bei der Prüfung der Sitzung. Ist nur die API nicht erreichbar,
 *   zeigt das schon ApiStatus mit "Offline". Dann erscheint keine zusätzliche Meldung.
 */
function AuthScreen({ sessionError, onSignIn }) {
  const [view, setView] = useState(LOGIN);
  const [isSessionErrorClosed, setIsSessionErrorClosed] = useState(false);

  let sessionErrorMessage = null;
  if (sessionError && !sessionError.isUnreachable && !isSessionErrorClosed) {
    sessionErrorMessage = sessionError.message;
  }

  let page = (
    <LoginPage onLogin={onSignIn} onShowRegister={() => setView(REGISTER)} />
  );
  if (view === REGISTER) {
    page = <RegisterPage onRegister={onSignIn} onShowLogin={() => setView(LOGIN)} />;
  }

  return (
    <>
      <div className="mb-6 flex items-center justify-end gap-2">
        <ApiStatus />
        <ThemeToggle />
      </div>
      <ErrorBanner
        message={sessionErrorMessage}
        onClose={() => setIsSessionErrorClosed(true)}
      />
      {page}
    </>
  );
}

export default AuthScreen;