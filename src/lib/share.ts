// ── Share helpers: copy the property link to the clipboard ──

/** Clean public link of the current page: origin + path, without query or hash. */
export function buildShareUrl(location: { origin: string; pathname: string }): string {
  return `${location.origin}${location.pathname}`;
}

/**
 * Copies text to the clipboard. Uses the async Clipboard API when the page is
 * a secure context, and falls back to a hidden textarea + execCommand for
 * older mobile browsers (iOS Safari needs setSelectionRange).
 * Resolves to true only when the copy succeeded.
 */
export async function copyText(text: string): Promise<boolean> {
  if (typeof window === "undefined") return false;

  if (window.isSecureContext && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Permission denied or unsupported: try the legacy path below.
    }
  }

  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.setAttribute("aria-hidden", "true");
  // 16px avoids the iOS zoom on focus; the element stays invisible.
  textarea.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;";
  document.body.appendChild(textarea);

  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, text.length);

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }

  document.body.removeChild(textarea);
  return copied;
}
