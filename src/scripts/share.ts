export type ShareOutcome = "shared" | "dismissed" | "copied" | "copy-failed";

export interface ShareData {
  title?: string;
  url?: string;
}

export interface ShareNavigator {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data: ShareData) => boolean;
  clipboard?: { writeText: (text: string) => Promise<void> };
}

/** komunikat widoczny dla odwiedzającego; null = nic nie pokazujemy */
export function shareMessage(outcome: ShareOutcome): string | null {
  if (outcome === "copied") return "skopiowano link";
  if (outcome === "copy-failed") return "nie udało się skopiować linku";
  return null;
}

// przeglądarka może mieć navigator.share, a jednak nie mieć czym udostępnić
// tego linku (np. pulpit bez celu udostępniania) — wtedy od razu kopiujemy adres
export function canShareLink(data: ShareData, nav: ShareNavigator): boolean {
  if (typeof nav.canShare !== "function") return true;
  try {
    return nav.canShare(data);
  } catch {
    return false;
  }
}

export async function copyText(
  text: string,
  nav: ShareNavigator,
  doc?: Document,
): Promise<boolean> {
  try {
    if (nav.clipboard) {
      await nav.clipboard.writeText(text);
      return true;
    }
  } catch {
    // brak asynchronicznego schowka (starsze Safari, kontekst bez HTTPS)
  }
  if (!doc) return false;
  try {
    const field = doc.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.style.position = "fixed";
    field.style.top = "-1000px";
    field.style.opacity = "0";
    doc.body.append(field);
    field.select();
    const ok = doc.execCommand("copy");
    field.remove();
    return ok;
  } catch {
    return false;
  }
}

export async function shareProduct(
  data: ShareData,
  nav: ShareNavigator,
  doc?: Document,
): Promise<ShareOutcome> {
  if (typeof nav.share === "function" && canShareLink(data, nav)) {
    try {
      await nav.share(data);
      return "shared";
    } catch (error) {
      // zamknięcie systemowego okna to nie błąd — nic nie pokazujemy
      if ((error as { name?: string } | null)?.name === "AbortError")
        return "dismissed";
      // inny błąd: zostaje skopiowanie linku
    }
  }
  const copied = await copyText(data.url ?? "", nav, doc);
  return copied ? "copied" : "copy-failed";
}
