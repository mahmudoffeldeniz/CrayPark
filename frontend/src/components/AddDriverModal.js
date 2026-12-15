import { validationHandler, Notice } from "./Feedback";
import { t } from "../i18n";

import React, { useEffect, useRef, useState } from "react";
import { X, UserPlus, Save } from "lucide-react";

const emptyForm = {
  firstName: "",
  lastName: "",
  phone: "",
  identityNumber: "",
  licenseNumber: "",
  licenseCategory: "",
  startDate: "",
  dailyPlan: "",
  carId: "",
  status: "active",
  notes: "",
};

export default function AddDriverModal({
  initial,
  cars = [],
  onClose,
  onSave,
  readOnly = false,
}) {
  const dialogRef = useRef(null);

  const [form, setForm] = useState(() => ({
    ...emptyForm,
    ...Object.fromEntries(
      Object.keys(emptyForm).map(key => [
        key,
        initial?.[key] ?? emptyForm[key],
      ])
    ),
  }));

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    const oldOverflow = document.body.style.overflow;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    document.body.style.overflow = "hidden";

    return () => {
      if (dialog?.open) {
        dialog.close();
      }

      document.body.style.overflow = oldOverflow;
    };
  }, []);

  const handleChange = e => {
    const { name, value } = e.target;

    setForm(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async e => {
    e.preventDefault();

    if (saving || readOnly) return;

    setSaving(true);
    setError("");

    try {
      await onSave({
        ...form,
        dailyPlan: Number(form.dailyPlan || 0),
        carId: form.carId || null,
      });

      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Sürücü yadda saxlanılmadı."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="cp-driver-modal"
      aria-labelledby="cp-driver-modal-title"
      onCancel={e => {
        e.preventDefault();
        if (!saving) onClose();
      }}
    >

      {/* HEADER */}

      <div className="cp-driver-modal-header">

        <div className="cp-driver-modal-heading">

          <UserPlus size={24} />

          <h2 id="cp-driver-modal-title">
            {readOnly
              ? t("Sürücü məlumatları")
              : initial
                ? t("Sürücünü redaktə et")
                : t("Yeni sürücü əlavə et")}
          </h2>

        </div>

        <button
          type="button"
          className="cp-driver-close"
          onClick={onClose}
          disabled={saving}
          aria-label={t("Bağla")}
        >
          <X size={22} />
        </button>

      </div>

      {/* FORM */}

      <form onInvalid={validationHandler(setError)} onSubmit={handleSubmit}>

        <div className="cp-driver-modal-body">

          {error && <Notice>{t(error)}</Notice>}

          <fieldset disabled={readOnly || saving}>

            <div className="cp-driver-form-grid">

              <label className="cp-driver-field">
                <span>{t("Ad *")}</span>

                <input
                  name="firstName"
                  value={form.firstName}
                  onChange={handleChange}
                  placeholder={t("Sürücünün adı")}
                  required
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Soyad *")}</span>

                <input
                  name="lastName"
                  value={form.lastName}
                  onChange={handleChange}
                  placeholder={t("Sürücünün soyadı")}
                  required
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Telefon nömrəsi *")}</span>

                <input
                  type="tel"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="+994 XX XXX XX XX"
                  required
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Şəxsiyyət vəsiqəsi")}</span>

                <input
                  name="identityNumber"
                  value={form.identityNumber}
                  onChange={handleChange}
                  placeholder="AA0000000"
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Sürücülük vəsiqəsi")}</span>

                <input
                  name="licenseNumber"
                  value={form.licenseNumber}
                  onChange={handleChange}
                  placeholder={t("Vəsiqə nömrəsi")}
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Sürücülük kateqoriyası")}</span>

                <input
                  name="licenseCategory"
                  value={form.licenseCategory}
                  onChange={handleChange}
                  placeholder="B"
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("İşə başlama tarixi")}</span>

                <input
                  type="date"
                  name="startDate"
                  value={form.startDate}
                  onChange={handleChange}
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Gündəlik plan (AZN)")}</span>

                <input
                  type="number"
                  name="dailyPlan"
                  min="0"
                  step="0.01"
                  value={form.dailyPlan}
                  onChange={handleChange}
                  placeholder="30.00"
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Avtomobil")}</span>

                <select
                  name="carId"
                  value={form.carId}
                  onChange={handleChange}
                >

                  <option value="">
                    {t("Avtomobil seçilməyib")}
                  </option>

                  {cars.map(car => (
                    <option
                      key={car.id}
                      value={car.id}
                    >
                      {car.title} ({String(car.id).slice(0, 8)})
                    </option>
                  ))}

                </select>
              </label>

              <label className="cp-driver-field">
                <span>{t("Status")}</span>

                <select
                  name="status"
                  value={form.status}
                  onChange={handleChange}
                >
                  <option value="active">
                    {t("Aktiv")}
                  </option>

                  <option value="passive">
                    {t("Passiv")}
                  </option>
                </select>
              </label>

            </div>

            <label className="cp-driver-field cp-driver-notes">

              <span>{t("Əlavə qeydlər")}</span>

              <textarea
                name="notes"
                rows={4}
                value={form.notes}
                onChange={handleChange}
                placeholder={t("Sürücü haqqında qeydlər...")}
              />

            </label>

          </fieldset>

        </div>

        {/* FOOTER */}

        <div className="cp-driver-modal-footer">

          <button
            type="button"
            className="cray-secondary-button"
            onClick={onClose}
            disabled={saving}
          >
            {t("Bağla")}
          </button>

          {!readOnly && (
            <button
              type="submit"
              className="cray-primary-button"
              disabled={saving}
            >
              <Save size={18} />

              {saving
                ? t("Yadda saxlanılır...")
                : t("Yadda saxla")}
            </button>
          )}

        </div>

      </form>

    </dialog>
  );
}
