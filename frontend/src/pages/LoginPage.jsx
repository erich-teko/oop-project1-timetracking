import AuthForm from "@/components/AuthForm";
import { Button } from "@/components/ui/button";
import { login } from "@/api/authApi";
import { validateLogin } from "@/lib/authFormRules";

/**
 * Anmeldeseite (US-02).
 * @param {{ onLogin: (user: object) => void, onShowRegister: () => void }} props
 */
function LoginPage({ onLogin, onShowRegister }) {
  return (
    <AuthForm
      title="Anmelden"
      submitLabel="Anmelden"
      submittingLabel="Wird angemeldet ..."
      passwordAutoComplete="current-password"
      validate={validateLogin}
      submit={login}
      onSuccess={onLogin}
    >
      Noch kein Konto?{" "}
      <Button type="button" variant="link" className="h-auto p-0" onClick={onShowRegister}>
        Jetzt registrieren
      </Button>
    </AuthForm>
  );
}

export default LoginPage;