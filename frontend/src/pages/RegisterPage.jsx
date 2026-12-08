import AuthForm from "@/components/AuthForm";
import { Button } from "@/components/ui/button";
import { register } from "@/api/authApi";
import { validateRegistration } from "@/lib/authFormRules";

/**
 * Registrierungsseite (US-01).
 * Nach der Registrierung ist man angemeldet (AK-01.1).
 * @param {{ onRegister: (user: object) => void, onShowLogin: () => void }} props
 */
function RegisterPage({ onRegister, onShowLogin }) {
  return (
    <AuthForm
      title="Registrieren"
      submitLabel="Konto erstellen"
      submittingLabel="Konto wird erstellt ..."
      passwordAutoComplete="new-password"
      validate={validateRegistration}
      submit={register}
      onSuccess={onRegister}
    >
      Schon ein Konto?{" "}
      <Button type="button" variant="link" className="h-auto p-0" onClick={onShowLogin}>
        Zur Anmeldung
      </Button>
    </AuthForm>
  );
}

export default RegisterPage;