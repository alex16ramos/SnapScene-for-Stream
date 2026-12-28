import { Locale, TranslationDictionary } from "./types";
import { es } from "./es";
import { en } from "./en";
import { pt } from "./pt";
import { de } from "./de";
import { fr } from "./fr";

export { LOCALE_OPTIONS } from "./types";
export type { Locale, TranslationDictionary, LocaleOption } from "./types";

export const dictionaries: Record<Locale, TranslationDictionary> = {
  es,
  en,
  pt,
  de,
  fr,
};
