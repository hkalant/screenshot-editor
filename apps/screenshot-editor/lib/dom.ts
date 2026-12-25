/** True when the event is aimed at something the user types into. */
export function isEditableTarget(target: EventTarget | null): boolean {
  // Events dispatched on window have the Window as target, which is not an Element.
  if (!(target instanceof Element)) return false;
  if (target.closest("input, textarea, select")) return true;
  return target instanceof HTMLElement && target.isContentEditable;
}

/** The kinds of input without text to delete. */
const TEXTLESS_INPUTS =
  "[type=button], [type=checkbox], [type=color], [type=file], [type=image], [type=radio], [type=range], [type=reset], [type=submit]";

/** True when Backspace deletes text in the event's target. */
export function isTextTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const field = target.closest("input, textarea");
  if (field) return !field.matches(`${TEXTLESS_INPUTS}, :disabled, [readonly]`);
  return target instanceof HTMLElement && target.isContentEditable;
}
