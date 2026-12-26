"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Beak } from "./beak";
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

// Dibujadas, porque Windows no enseña los emojis de banderas. El botón redondo las recorta.
const FLAGS: Record<Lang, React.ReactNode> = {
  en: (
    <>
      <path fill="#1f3b84" d="M0 0h30v30H0z" />
      <path stroke="#fff" strokeWidth="6" d="m0 0 30 30M30 0 0 30" />
      <path stroke="#d22f3c" strokeWidth="2.4" d="m0 0 30 30M30 0 0 30" />
      <path stroke="#fff" strokeWidth="9.5" d="M15 0v30M0 15h30" />
      <path stroke="#d22f3c" strokeWidth="5.5" d="M15 0v30M0 15h30" />
    </>
  ),
  es: <><path fill="#c8102e" d="M0 0h30v30H0z" /><path fill="#ffc72c" d="M0 7.5h30v15H0z" /></>,
  fr: <><path fill="#fff" d="M0 0h30v30H0z" /><path fill="#1f3f94" d="M0 0h10v30H0z" /><path fill="#e1333f" d="M20 0h10v30H20z" /></>,
  de: <><path fill="#1a1a1a" d="M0 0h30v10H0z" /><path fill="#d8232a" d="M0 10h30v10H0z" /><path fill="#ffce00" d="M0 20h30v10H0z" /></>,
  it: <><path fill="#fff" d="M0 0h30v30H0z" /><path fill="#0b8f47" d="M0 0h10v30H0z" /><path fill="#d0303c" d="M20 0h10v30H20z" /></>,
  pt: <><path fill="#16994a" d="M0 0h30v30H0z" /><path fill="#ffdc1f" d="M15 5 28 15 15 25 2 15z" /><circle fill="#24408e" cx="15" cy="15" r="5.2" /></>,
};

const Flag = ({ lang }: { lang: Lang }) => <svg viewBox="0 0 30 30" aria-hidden="true">{FLAGS[lang]}</svg>;

/** La lista son banderas, y su nombre lo leen los lectores de pantalla y sale al pasar el ratón. */
export function LangPicker() {
  const { lang, setLang, t } = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => !box.current!.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current!.focus();
    };
    addEventListener("pointerdown", outside);
    addEventListener("focusin", outside);
    addEventListener("keydown", key);
    return () => {
      removeEventListener("pointerdown", outside);
      removeEventListener("focusin", outside);
      removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div className="lang" ref={box}>
      <button ref={button} className="flag" aria-expanded={open} aria-controls="flags" aria-label={`${t.header.language}: ${LANGUAGES[lang]}`} onClick={() => setOpen(!open)}><Flag lang={lang} /></button>
      {open && (
        <div id="flags" className="flags popped" role="group" aria-label={t.header.language}>
          <Beak of="flags" />
          {(Object.keys(LANGUAGES) as Lang[]).map((l) => (
            <button
              key={l}
              className="flag"
              lang={l}
              title={LANGUAGES[l]}
              aria-label={LANGUAGES[l]}
              aria-pressed={l === lang}
              onClick={() => {
                setLang(l);
                setOpen(false);
                button.current!.focus();
              }}
            >
              <Flag lang={l} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
