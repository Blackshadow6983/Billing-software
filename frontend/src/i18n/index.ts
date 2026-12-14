import en from "./locales/en.json";
import mr from "./locales/mr.json";

export type Language = "en" | "mr";
export type TranslationSchema = typeof en;

export const translations: Record<Language, TranslationSchema> = {
  en,
  mr,
};
