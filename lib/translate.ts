import { es } from "@/lib/translations/es";

export type Lang = "en" | "es";
export type Vars = Record<string, string | number>;

// English text is the key; missing Spanish entries fall back to English.
export function translate(lang: Lang, text: string, vars?: Vars): string {
  let out = lang === "es" ? es[text] ?? text : text;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(String(v));
  }
  return out;
}

export function dateLocale(lang: Lang): string | undefined {
  return lang === "es" ? "es" : undefined;
}
