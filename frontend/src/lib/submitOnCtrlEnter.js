/**
 * Sendet das Formular mit Ctrl+Enter ab, auf dem Mac mit Cmd+Enter.
 * In einem mehrzeiligen Textfeld ergibt Enter allein weiterhin eine neue Zeile.
 * @param {{
 *   key: string, ctrlKey: boolean, metaKey: boolean,
 *   preventDefault: () => void, currentTarget: { form: { requestSubmit: () => void } },
 * }} event Tastendruck im Textfeld
 */
export function submitOnCtrlEnter(event) {
  if (event.key !== "Enter" || !(event.ctrlKey || event.metaKey)) {
    return;
  }
  event.preventDefault();
  event.currentTarget.form.requestSubmit();
}
