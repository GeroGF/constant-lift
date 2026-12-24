"use client";

import { createContext, useContext, useState } from "react";
import { formatFor, LANG_COOKIE, LANGUAGES, MESSAGES, type Lang } from "@/lib/i18n";

const Context = createContext<{ lang: Lang; setLang: (lang: Lang) => void }>({ lang: "en", setLang: () => {} });

export function LangProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, set] = useState(initial);

  function setLang(next: Lang) {
    set(next);
    document.documentElement.lang = next;
    document.title = MESSAGES[next].meta.title;
    // El servidor lee esta cookie para abrir la página ya en su idioma.
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  return <Context.Provider value={{ lang, setLang }}>{children}</Context.Provider>;
}

/** Los textos (`t`) y los formatos (`f`) del idioma actual. */
export function useLang() {
  const { lang, setLang } = useContext(Context);
  return { lang, setLang, t: MESSAGES[lang], f: formatFor(lang) };
}

export function LangPicker() {
  const { lang, setLang, t } = useLang();
  return (
    <label className="lang" title={t.header.language}>
      <span aria-hidden="true">{lang.toUpperCase()}</span>
      <select aria-label={t.header.language} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
        {(Object.keys(LANGUAGES) as Lang[]).map((l) => <option key={l} value={l} lang={l}>{LANGUAGES[l]}</option>)}
      </select>
    </label>
  );
}
