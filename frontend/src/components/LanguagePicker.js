import React, { useRef } from "react";
import { Check, ChevronDown, Globe2, X } from "lucide-react";
import { languages, t } from "../i18n";
import "./LanguagePicker.css";

function Flag({ code }) {
  return (
    <svg className="language-flag" viewBox="0 0 36 24" aria-hidden="true">
      {code === "az" && (
        <>
          <path fill="#009ac3" d="M0 0h36v8H0z" />
          <path fill="#ed2939" d="M0 8h36v8H0z" />
          <path fill="#00a95c" d="M0 16h36v8H0z" />
          <circle cx="17" cy="12" r="3" fill="white" />
          <circle cx="17.7" cy="12" r="2.5" fill="#ed2939" />
          <path fill="white" d="m21 10 .4 1 1-.4-.4 1 1 .4-1 .4.4 1-1-.4-.4 1-.4-1-1 .4.4-1-1-.4 1-.4-.4-1 1 .4Z" />
        </>
      )}
      {code === "en" && (
        <>
          <path fill="#163673" d="M0 0h36v24H0z" />
          <path stroke="white" strokeWidth="5" d="m0 0 36 24M0 24 36 0" />
          <path stroke="#ce1737" strokeWidth="2" d="m0 0 36 24M0 24 36 0" />
          <path stroke="white" strokeWidth="8" d="M18 0v24M0 12h36" />
          <path stroke="#ce1737" strokeWidth="4.5" d="M18 0v24M0 12h36" />
        </>
      )}
      {code === "ru" && (
        <>
          <path fill="white" d="M0 0h36v8H0z" />
          <path fill="#154aa2" d="M0 8h36v8H0z" />
          <path fill="#df3438" d="M0 16h36v8H0z" />
        </>
      )}
    </svg>
  );
}

export default function LanguagePicker({ current, onChange }) {
  const dialog = useRef(null);
  const active = useRef(null);

  function openPicker() {
    dialog.current.showModal();
    active.current.focus();
  }

  return (
    <>
      <button
        type="button"
        className="cray-language"
        onClick={openPicker}
        aria-haspopup="dialog"
        aria-label={t("Dil seçin") + ", " + languages[current]}
        title={t("Dil seçin")}
      >
        <Flag code={current} />
        {current.toUpperCase()}
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        className="language-dialog"
        aria-labelledby="language-heading"
        onClick={event => {
          if (event.target === event.currentTarget) dialog.current.close();
        }}
      >
        <div className="language-panel">
          <div className="language-heading">
            <Globe2 className="language-globe" aria-hidden="true" />
            <div>
              <small>CRAY PARK</small>
              <h2 id="language-heading">{t("Dil seçin")}</h2>
            </div>
            <button
              type="button"
              className="language-close"
              aria-label={t("Bağla")}
              onClick={() => dialog.current.close()}
            >
              <X size={19} />
            </button>
          </div>
          {Object.entries(languages).map(([code, name]) => (
            <button
              key={code}
              type="button"
              ref={current === code ? active : null}
              className="language-option"
              aria-pressed={current === code}
              onClick={() => {
                onChange(code);
                dialog.current.close();
              }}
            >
              <Flag code={code} />
              <span lang={code}>{name}</span>
              <small aria-hidden="true">{code.toUpperCase()}</small>
              <span className="language-indicator" aria-hidden="true">
                {current === code && <Check size={14} strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
