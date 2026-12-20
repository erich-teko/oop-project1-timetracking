/**
 * Aktionen der Rückfrage zum Projektabschluss (AK-12.1).
 *
 * @param {{
 *   project: object,
 *   onConfirm: (project: object) => Promise<void> | void,
 *   setOpen: (open: boolean) => void,
 * }} dialog
 * @returns {{ confirm: () => Promise<void> | void, changeOpen: (open: boolean) => void }}
 */
export function closeProjectDialogActions({ project, onConfirm, setOpen }) {
  function confirm() {
    setOpen(false);
    return onConfirm(project);
  }

  function changeOpen(open) {
    setOpen(open);
  }

  return { confirm, changeOpen };
}
