import { describe, expect, test } from "bun:test";
import {
  canShareLink,
  shareMessage,
  shareProduct,
  type ShareNavigator,
} from "./share";

const LINK = "https://iramako.pl/produkty/hydrolat-rozany";
const DATA = { title: "hydrolat różany — iramako", url: LINK };

/** tylko to, czego potrzebuje awaryjne kopiowanie przez document.execCommand */
const fakeDocument = (execOk: boolean) =>
  ({
    createElement: () => ({
      value: "",
      readOnly: false,
      style: {} as Record<string, string>,
      select() {},
      remove() {},
    }),
    body: { append() {} },
    execCommand: (command: string) => command === "copy" && execOk,
  }) as unknown as Document;

describe("shareProduct", () => {
  test("telefon: link trafia do systemowego okna udostępniania", async () => {
    const shared: unknown[] = [];
    const writes: string[] = [];
    const nav: ShareNavigator = {
      share: async (data) => {
        shared.push(data);
      },
      canShare: () => true,
      clipboard: {
        writeText: async (text) => {
          writes.push(text);
        },
      },
    };

    const outcome = await shareProduct(DATA, nav);

    expect(outcome).toBe("shared");
    expect(shared).toEqual([DATA]);
    expect(writes).toEqual([]);
    expect(shareMessage(outcome)).toBeNull();
  });

  test("zamknięcie systemowego okna nie jest błędem i nic nie kopiuje", async () => {
    const writes: string[] = [];
    const nav: ShareNavigator = {
      share: async () => {
        throw Object.assign(new Error("anulowano"), { name: "AbortError" });
      },
      canShare: () => true,
      clipboard: {
        writeText: async (text) => {
          writes.push(text);
        },
      },
    };

    const outcome = await shareProduct(DATA, nav);

    expect(outcome).toBe("dismissed");
    expect(writes).toEqual([]);
    expect(shareMessage(outcome)).toBeNull();
  });

  test("pulpit bez celu udostępniania (canShare === false) kopiuje link", async () => {
    const writes: string[] = [];
    let shareCalls = 0;
    const nav: ShareNavigator = {
      share: async () => {
        shareCalls += 1;
      },
      canShare: () => false,
      clipboard: {
        writeText: async (text) => {
          writes.push(text);
        },
      },
    };

    const outcome = await shareProduct(DATA, nav);

    expect(shareCalls).toBe(0);
    expect(outcome).toBe("copied");
    expect(writes).toEqual([LINK]);
    expect(shareMessage(outcome)).toBe("skopiowano link");
  });

  test("brak navigator.share (np. Firefox na komputerze) kopiuje link", async () => {
    const writes: string[] = [];
    const nav: ShareNavigator = {
      clipboard: {
        writeText: async (text) => {
          writes.push(text);
        },
      },
    };

    const outcome = await shareProduct(DATA, nav);

    expect(outcome).toBe("copied");
    expect(writes).toEqual([LINK]);
    expect(shareMessage(outcome)).toBe("skopiowano link");
  });

  test("błąd systemowego udostępniania schodzi do kopiowania", async () => {
    const writes: string[] = [];
    const nav: ShareNavigator = {
      share: async () => {
        throw Object.assign(new Error("brak zgody"), {
          name: "NotAllowedError",
        });
      },
      canShare: () => true,
      clipboard: {
        writeText: async (text) => {
          writes.push(text);
        },
      },
    };

    const outcome = await shareProduct(DATA, nav);

    expect(outcome).toBe("copied");
    expect(writes).toEqual([LINK]);
  });

  test("stary schowek: awaryjne kopiowanie przez textarea", async () => {
    const nav: ShareNavigator = {
      clipboard: {
        writeText: async () => {
          throw new Error("brak dostępu do schowka");
        },
      },
    };

    const outcome = await shareProduct(DATA, nav, fakeDocument(true));

    expect(outcome).toBe("copied");
    expect(shareMessage(outcome)).toBe("skopiowano link");
  });

  test("gdy nie da się skopiować, pojawia się komunikat o błędzie", async () => {
    const nav: ShareNavigator = {
      clipboard: {
        writeText: async () => {
          throw new Error("brak dostępu do schowka");
        },
      },
    };

    const outcome = await shareProduct(DATA, nav, fakeDocument(false));

    expect(outcome).toBe("copy-failed");
    expect(shareMessage(outcome)).toBe("nie udało się skopiować linku");
  });
});

describe("canShareLink", () => {
  test("przeglądarka bez canShare próbuje systemowego udostępniania", () => {
    expect(canShareLink(DATA, { share: async () => {} })).toBe(true);
  });

  test("wyjątek z canShare traktujemy jak brak możliwości udostępnienia", () => {
    expect(
      canShareLink(DATA, {
        canShare: () => {
          throw new Error("nieobsługiwany link");
        },
      }),
    ).toBe(false);
  });
});
