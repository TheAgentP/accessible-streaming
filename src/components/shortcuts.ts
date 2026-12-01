/*
 * Keyboard shortcuts for experienced viewers:
 *   `          open / close the Accessibility pop-up (any page)
 *   Space      play / pause (Watch View)
 *   ← / →      back / forward 15 seconds (Watch View)
 *
 * They never fire while typing (search box), with Ctrl / Alt / Cmd held
 * (browser and system shortcuts), or for a key that's being held down (so a
 * held or shaky press doesn't repeat).
 */

/** Typing into a text box: its keys are text, not shortcuts. */
export function isTyping(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (target.isContentEditable) return true;
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
    if (target instanceof HTMLInputElement) {
        return !["button", "checkbox", "radio", "range", "submit", "reset", "color", "file", "image"].includes(
            target.type,
        );
    }
    return false;
}

/** A key press that may be a shortcut (see above). */
export function isShortcutPress(e: KeyboardEvent): boolean {
    return !e.defaultPrevented && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey && !isTyping(e.target);
}

/** Pop-ups (modal dialogs) open right now. */
export function openPopups(): HTMLDialogElement[] {
    try {
        return Array.from(document.querySelectorAll("dialog")).filter((d) => d.matches(":modal"));
    } catch {
        return Array.from(document.querySelectorAll("dialog[open]"));
    }
}
