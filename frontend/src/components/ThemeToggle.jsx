import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toggleTheme } from "@/lib/theme";

/**
 * Knopf zum Wechseln zwischen hellem und dunklem Theme.
 * Das Symbol zeigt das Ziel: Mond im hellen, Sonne im dunklen Theme.
 */
function ThemeToggle() {
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="Helles oder dunkles Theme wählen"
      title="Helles oder dunkles Theme wählen"
      onClick={() => toggleTheme()}
    >
      <Moon aria-hidden="true" className="dark:hidden" />
      <Sun aria-hidden="true" className="hidden dark:block" />
    </Button>
  );
}

export default ThemeToggle;
