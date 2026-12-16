import { validationHandler, Notice, useFeedback } from "../components/Feedback";
import { t } from "../i18n";
import { BACKEND_ORIGIN } from "../services/apiOrigin";

import React, { useEffect, useState } from "react";
import axios from "axios";

import {
  ShieldCheck,
  Bell,
  Save,
  LockKeyhole,
  RotateCcw,
} from "lucide-react";

import {
  getServiceSettings,
  saveServiceSettings,
  defaultServiceSettings,
} from "../utils/servicePreferences";

import "./Drivers.css";
import "./Settings.css";

const emptyCredentials = {
  newEmail: "",
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export default function Settings({ user, token, onLogin, onCredentialsChanged }) {
  const [credentials, setCredentials] = useState(emptyCredentials);

  const { notify, revision } = useFeedback();
  const [preferences, setPreferences] = useState(
    () => getServiceSettings(user?.id)
  );

  const userId = user?.id;
  useEffect(() => {
    setPreferences(getServiceSettings(userId));
  }, [userId, revision]);

  const [credentialsMessage, setCredentialsMessage] =
    useState(null);

  const [settingsMessage, setSettingsMessage] =
    useState(null);

  const [saving, setSaving] = useState(false);

  const changeCredentials = e => {
    const { name, value } = e.target;
    setCredentials(prev => ({ ...prev, [name]: value }));
  };

  const submitCredentials = async e => {
    e.preventDefault();
    if (saving) return;

    const { currentPassword, newPassword, confirmPassword } = credentials;
    const newEmail = credentials.newEmail.trim();
    const update = { currentPassword };

    if (newEmail && newEmail !== user.email) update.newEmail = newEmail;
    if (newPassword) update.newPassword = newPassword;

    if (newPassword !== confirmPassword) {
      setCredentialsMessage({ error: true, text: "Yeni şifrələr uyğun gəlmir." });
      return;
    }

    if (!update.newEmail && !update.newPassword) {
      setCredentialsMessage({ error: true, text: "Yeni e-poçt və ya yeni şifrə daxil edin." });
      return;
    }

    setCredentialsMessage(null);
    setSaving(true);

    try {
      const { data } = await axios.put(
        `${BACKEND_ORIGIN}/api/auth/change-credentials`,
        update,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      onCredentialsChanged(data, token);
      setCredentials(emptyCredentials);
      setCredentialsMessage({ error: false, text: data.message });
    } catch (err) {
      setCredentialsMessage({
        error: true,
        text: err.response?.data?.message || "Giriş məlumatları yenilənmədi.",
      });
    } finally {
      setSaving(false);
    }
  };

  const submitPreferences = e => {
    e.preventDefault();

    const values = {
      reminderDays: Number(preferences.reminderDays),
      reminderKm: Number(preferences.reminderKm),
    };

    try {
      const previous = getServiceSettings(userId);
      saveServiceSettings(userId, values);
      setSettingsMessage(null);
      notify("Servis parametrləri yadda saxlanıldı.", {
        scope: "settings",
        undo: () => {
          const current = getServiceSettings(userId);
          if (current.reminderDays !== values.reminderDays || current.reminderKm !== values.reminderKm) {
            throw new Error("Əlaqəli məlumat dəyişib. Əvvəlcə son dəyişikliyi geri qaytarın.");
          }
          saveServiceSettings(userId, previous);
        },
      });
    } catch {
      setSettingsMessage({
        error: true,
        text: "Parametrləri saxlamaq mümkün olmadı.",
      });
    }
  };

  const message = value => value && (
    <Notice type={value.error ? "error" : "success"}>{t(value.text)}</Notice>
  );

  if (!user?.id || !token) {
    return (
      <div className="cray-page">
        <div className="cray-coming-soon">

          <LockKeyhole size={42} />

          <h2>{t("Giriş tələb olunur")}</h2>

          <button
            className="cray-primary-button"
            onClick={onLogin}
          >
            {t("Daxil ol")}
          </button>

        </div>
      </div>
    );
  }

  return (
    <div className="cray-page cp-settings-page">

      <div className="cray-page-heading">
        <div>
          <span className="cray-eyebrow">
            {t("SYSTEM SETTINGS")}
          </span>

          <h1>{t("Tənzimləmələr")}</h1>

          <p>{t("Hesab və sistem parametrləri")}</p>
        </div>
      </div>

      <div className="cp-settings-grid">

        {/* SIGN-IN DETAILS */}

        <section className="cp-settings-card">

          <div className="cp-settings-header">
            <ShieldCheck size={27} />

            <div>
              <h2>{t("Hesab təhlükəsizliyi")}</h2>
              <p>{t("Giriş e-poçtunuzu və ya şifrənizi yeniləyin.")}</p>
            </div>
          </div>

          <form
            onSubmit={submitCredentials}
            onInvalid={validationHandler(text => setCredentialsMessage({ error: true, text }))}
          >

            {message(credentialsMessage)}

            <label className="cp-driver-field">
              <span>{t("Yeni e-poçt")}</span>
              <input
                type="email"
                name="newEmail"
                autoComplete="email"
                maxLength={254}
                value={credentials.newEmail}
                onChange={changeCredentials}
                disabled={saving}
              />
              <small className="cp-settings-hint">
                {t("Cari e-poçt: {email}", { email: user.email })}
              </small>
            </label>

            <label className="cp-driver-field">
              <span>{t("Cari şifrə")}</span>

              <input
                type="password"
                name="currentPassword"
                autoComplete="current-password"
                value={credentials.currentPassword}
                onChange={changeCredentials}
                disabled={saving}
                required
              />
            </label>

            <label className="cp-driver-field">
              <span>{t("Yeni şifrə")}</span>

              <input
                type="password"
                name="newPassword"
                autoComplete="new-password"
                minLength={8}
                value={credentials.newPassword}
                onChange={changeCredentials}
                disabled={saving}
              />
            </label>

            <label className="cp-driver-field">
              <span>{t("Yeni şifrəni təkrarla")}</span>

              <input
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                minLength={8}
                value={credentials.confirmPassword}
                onChange={changeCredentials}
                disabled={saving}
              />
            </label>

            <p className="cp-settings-hint">
              {t("Yalnız dəyişmək istədiyiniz məlumatı və cari şifrənizi daxil edin.")}
            </p>

            <button
              className="cray-primary-button"
              type="submit"
              disabled={saving}
            >
              <Save size={18} />

              {t(saving ? "Yadda saxlanılır..." : "Yadda saxla")}
            </button>

          </form>
        </section>

        {/* SERVICE SETTINGS */}

        <section className="cp-settings-card">

          <div className="cp-settings-header">
            <Bell size={27} />

            <div>
              <h2>{t("Servis xəbərdarlıqları")}</h2>
              <p>{t("Xəbərdarlıq hədlərini idarə edin.")}</p>
            </div>
          </div>

          <form
            onSubmit={submitPreferences}
            onInvalid={validationHandler(text => setSettingsMessage({ error: true, text }))}
          >

            {message(settingsMessage)}

            <label className="cp-driver-field">

              <span>{t("Servisdən neçə gün əvvəl?")}</span>

              <input
                type="number"
                min="0"
                max="365"
                step="1"
                value={preferences.reminderDays}
                onChange={e =>
                  setPreferences(prev => ({
                    ...prev,
                    reminderDays: e.target.value,
                  }))
                }
                required
              />

            </label>

            <label className="cp-driver-field">

              <span>{t("Servisə neçə kilometr qaldıqda?")}</span>

              <input
                type="number"
                min="0"
                max="100000"
                step="1"
                value={preferences.reminderKm}
                onChange={e =>
                  setPreferences(prev => ({
                    ...prev,
                    reminderKm: e.target.value,
                  }))
                }
                required
              />

            </label>

            <p className="cp-settings-hint">
              {t("Bu parametrlər paneldə göstərilən servis xəbərdarlıqlarına tətbiq olunur.")}
            </p>

            <div className="cp-settings-actions">

              <button
                type="button"
                className="cray-secondary-button"
                onClick={() => {
                  setPreferences({
                    ...defaultServiceSettings,
                  });
                  setSettingsMessage(null);
                }}
              >
                <RotateCcw size={16} />
                {t("Standart")}
              </button>

              <button
                type="submit"
                className="cray-primary-button"
              >
                <Save size={18} />
                {t("Yadda saxla")}
              </button>

            </div>

          </form>

        </section>

      </div>

    </div>
  );
}
