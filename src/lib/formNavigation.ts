import type { FocusEvent, FormEvent, KeyboardEvent, MouseEvent } from "react";

const SEQUENTIAL_CONTROL_SELECTOR =
  'input:not([type="hidden"]), select, textarea, button[type="submit"], button:not([type])';

const SELECTABLE_INPUT_TYPES = new Set(["text", "search", "tel", "url", "email", "password"]);

const openSelects = new WeakSet<HTMLSelectElement>();

function isElementVisible(element: HTMLElement): boolean {
  if (element.getClientRects().length === 0) return false;
  return window.getComputedStyle(element).visibility !== "hidden";
}

function isSequentialControl(element: HTMLElement): boolean {
  if ("disabled" in element && Boolean((element as HTMLInputElement).disabled)) {
    return false;
  }
  if (
    (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) &&
    element.readOnly
  ) {
    return false;
  }
  if (element.tabIndex < 0 || element.getAttribute("tabindex") === "-1") {
    return false;
  }
  if (element instanceof HTMLInputElement && element.type === "hidden") {
    return false;
  }
  return isElementVisible(element);
}

/**
 * Returns the ordered list of editable controls and the primary submit button
 * inside a form so Tab and Enter move sequentially without stopping on
 * read-only fields or auxiliary action buttons.
 */
export function getSequentialFormControls(form: HTMLFormElement): HTMLElement[] {
  const candidates = Array.from(form.querySelectorAll<HTMLElement>(SEQUENTIAL_CONTROL_SELECTOR));
  return candidates.filter(isSequentialControl);
}

function focusControl(element: HTMLElement): void {
  element.focus();
  if (
    element instanceof HTMLInputElement &&
    !element.readOnly &&
    SELECTABLE_INPUT_TYPES.has(element.type)
  ) {
    element.select();
  }
}

function moveFocusInForm(
  form: HTMLFormElement,
  current: HTMLElement,
  direction: 1 | -1,
): boolean {
  const controls = getSequentialFormControls(form);
  const currentIndex = controls.indexOf(current);
  if (currentIndex < 0) return false;

  const nextIndex = currentIndex + direction;
  if (nextIndex < 0 || nextIndex >= controls.length) {
    return false;
  }

  focusControl(controls[nextIndex]);
  return true;
}

function handleSequentialFormKeyDown(event: KeyboardEvent<HTMLFormElement>): void {
  if (event.nativeEvent.isComposing || event.ctrlKey || event.metaKey || event.altKey) {
    if (
      event.altKey &&
      (event.key === "ArrowDown" || event.key === "ArrowUp") &&
      event.target instanceof HTMLSelectElement
    ) {
      openSelects.add(event.target);
    }
    return;
  }

  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  if (target instanceof HTMLSelectElement) {
    if (event.key === " " || event.key === "F4") {
      openSelects.add(target);
      return;
    }
    if (event.key === "Escape") {
      openSelects.delete(target);
      return;
    }
  }

  if (event.key !== "Enter") return;

  // Buttons should keep native Enter activation (e.g. submitting on the submit button).
  if (target instanceof HTMLButtonElement) return;

  // Multi-line textareas keep Enter for inserting newlines; Tab still moves sequentially.
  if (target instanceof HTMLTextAreaElement) return;

  // File inputs rely on Enter/Space to open the OS file chooser.
  if (target instanceof HTMLInputElement && target.type === "file") return;

  const form = event.currentTarget;
  const direction: 1 | -1 = event.shiftKey ? -1 : 1;

  if (target instanceof HTMLSelectElement) {
    if (openSelects.has(target)) {
      // Let the browser commit the highlighted option and close the popup before advancing.
      openSelects.delete(target);
      window.setTimeout(() => {
        moveFocusInForm(form, target, direction);
      }, 0);
      return;
    }

    event.preventDefault();
    moveFocusInForm(form, target, direction);
    return;
  }

  // Prevent premature form submission when pressing Enter inside inputs.
  event.preventDefault();
  moveFocusInForm(form, target, direction);
}

function handleSequentialFormMouseDown(event: MouseEvent<HTMLFormElement>): void {
  const target = event.target;
  if (!(target instanceof HTMLSelectElement)) return;
  if (openSelects.has(target)) {
    openSelects.delete(target);
  } else {
    openSelects.add(target);
  }
}

function handleSequentialFormChange(event: FormEvent<HTMLFormElement>): void {
  if (event.target instanceof HTMLSelectElement) {
    openSelects.delete(event.target);
  }
}

function handleSequentialFormBlur(event: FocusEvent<HTMLFormElement>): void {
  if (event.target instanceof HTMLSelectElement) {
    openSelects.delete(event.target);
  }
}

/**
 * Props to spread onto any `<form>` so pressing Enter or Tab moves focus
 * sequentially through inputs to the submit button.
 */
export const sequentialFormProps = {
  onKeyDown: handleSequentialFormKeyDown,
  onMouseDown: handleSequentialFormMouseDown,
  onChange: handleSequentialFormChange,
  onBlur: handleSequentialFormBlur,
} as const;
