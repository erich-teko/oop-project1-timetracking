function ErrorBanner({ message, onClose }) {
  if (!message) {
    return null;
  }

  return (
    <div
      role="alert"
      className="mb-6 flex items-center justify-between gap-4 rounded-md border border-destructive/50 bg-destructive/10 p-4 text-destructive"
    >
      <p>{message}</p>

      <button type="button" onClick={onClose} className="text-sm underline">
        Schliessen
      </button>
    </div>
  );
}

export default ErrorBanner;
