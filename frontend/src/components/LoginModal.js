import React, { useLayoutEffect, useRef, useState } from "react";
import axios from "axios";
import { Eye, EyeOff, LockKeyhole, LogIn, Mail, X } from "lucide-react";
import BrandLogo from "./BrandLogo";
import { Notice, validationHandler } from "./Feedback";
import { t } from "../i18n";
import { BACKEND_ORIGIN } from "../services/apiOrigin";
import "./LoginModal.css";

export default function LoginModal({ onClose, onLogged }) {
  const dialog = useRef(null);
  const emailField = useRef(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    emailField.current.focus();
    return () => element.close();
  }, []);

  function dismiss() {
    if (!pending) onClose();
  }

  async function submit(event) {
    event.preventDefault();
    if (pending) return;

    setError("");
    setPending(true);
    try {
      const { data } = await axios.post(
        `${BACKEND_ORIGIN}/api/auth/login`,
        { email, password },
        { timeout: 15000 }
      );
      onLogged(data);
    } catch (err) {
      setError(err.response?.data?.message || "Giriş mümkün olmadı. Yenidən cəhd edin.");
      setPending(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className="cray-login-dialog"
      aria-labelledby="cray-login-title"
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
    >
      <div className="cray-login-panel">
        <header className="cray-login-brand">
          <BrandLogo />
          <button type="button" className="cray-login-close" onClick={dismiss}
            disabled={pending} aria-label={t("Bağla")}>
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        <form className="cray-login-form" onSubmit={submit} onInvalid={validationHandler(setError)}>
          <div className="cray-login-heading">
            <h2 id="cray-login-title">{t("Hesabınıza daxil olun")}</h2>
            <p>{t("İdarəetmə panelinə giriş üçün e-poçt və şifrənizi daxil edin.")}</p>
          </div>

          {error && <Notice>{t(error)}</Notice>}

          <div className="cray-login-field">
            <label htmlFor="cray-login-email">{t("Email")}</label>
            <div className="cray-login-input">
              <Mail size={18} aria-hidden="true" />
              <input
                ref={emailField}
                id="cray-login-email"
                name="email"
                type="text"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                onChange={event => setEmail(event.target.value)}
                readOnly={pending}
                required
              />
            </div>
          </div>

          <div className="cray-login-field">
            <label htmlFor="cray-login-password">{t("Password")}</label>
            <div className="cray-login-input">
              <LockKeyhole size={18} aria-hidden="true" />
              <input
                id="cray-login-password"
                name="password"
                type={visible ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={event => setPassword(event.target.value)}
                readOnly={pending}
                required
              />
              <button
                type="button"
                className="cray-login-visibility"
                aria-label={t(visible ? "Şifrəni gizlət" : "Şifrəni göstər")}
                onClick={() => setVisible(previous => !previous)}
              >
                {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
              </button>
            </div>
          </div>

          <button type="submit" className="cray-primary-button" disabled={pending}>
            <LogIn size={18} aria-hidden="true" />
            {t(pending ? "Giriş edilir..." : "Daxil ol")}
          </button>
        </form>
      </div>
    </dialog>
  );
}
