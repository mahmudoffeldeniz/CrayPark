import { validationHandler, Notice } from "./Feedback";
import { t } from "../i18n";

import React, { useEffect, useRef, useState } from "react";
import { X, Wrench, Save } from "lucide-react";

export const SERVICE_TYPES = {
  oil: "Yağ dəyişimi",
  filter: "Filtr dəyişimi",
  tires: "Təkər dəyişimi",
  brakes: "Əyləc sistemi",
  engine: "Mühərrik",
  repair: "Ümumi təmir",
  inspection: "Texniki baxış",
  insurance: "Sığorta",
  other: "Digər xidmətlər",
};

export function getToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Baku",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find(p => p.type === "year").value;
  const month = parts.find(p => p.type === "month").value;
  const day = parts.find(p => p.type === "day").value;

  return `${year}-${month}-${day}`;
}

export default function AddServiceModal({
  initial,
  cars = [],
  onClose,
  onSave,
  readOnly = false,
}) {
  const dialogRef = useRef(null);

  const [form, setForm] = useState({
    carId: initial?.carId || "",
    title: initial?.title || "",
    type: initial?.type || "oil",
    date: initial?.date || getToday(),
    mileage: initial?.mileage ?? "",
    nextMileage: initial?.nextMileage ?? "",
    nextDate: initial?.nextDate || "",
    cost: initial?.cost ?? "",
    provider: initial?.provider || "",
    notes: initial?.notes || "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    const previous = document.body.style.overflow;

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    document.body.style.overflow = "hidden";

    return () => {
      if (dialog?.open) dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);

  const change = e => {
    const { name, value } = e.target;

    setForm(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const changeType = e => {
    const type = e.target.value;

    setForm(prev => ({
      ...prev,
      type,
      title:
        !prev.title ||
        prev.title === t(SERVICE_TYPES[prev.type])
          ? t(SERVICE_TYPES[type])
          : prev.title,
    }));
  };

  const submit = async e => {
    e.preventDefault();

    if (saving || readOnly) return;

    setError("");

    if (
      form.mileage !== "" &&
      form.nextMileage !== "" &&
      Number(form.nextMileage) <= Number(form.mileage)
    ) {
      setError(
        "Növbəti servis kilometri cari kilometrdən böyük olmalıdır."
      );
      return;
    }

    setSaving(true);

    try {
      await onSave({
        ...form,
        title: form.title.trim(),
        mileage:
          form.mileage === ""
            ? null
            : Number(form.mileage),
        nextMileage:
          form.nextMileage === ""
            ? null
            : Number(form.nextMileage),
        cost: Number(form.cost || 0),
      });

      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Servis qeydi yadda saxlanılmadı."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="cp-driver-modal cp-service-modal"
      aria-labelledby="service-modal-title"
      onCancel={e => {
        e.preventDefault();
        if (!saving) onClose();
      }}
    >
      {/* HEADER */}

      <div className="cp-driver-modal-header">

        <div className="cp-driver-modal-heading">
          <Wrench size={24} />

          <h2 id="service-modal-title">
            {readOnly
              ? t("Servis məlumatları")
              : initial
                ? t("Servisi redaktə et")
                : t("Yeni servis əlavə et")}
          </h2>
        </div>

        <button
          type="button"
          className="cp-driver-close"
          disabled={saving}
          onClick={onClose}
          aria-label={t("Bağla")}
        >
          <X size={22} />
        </button>

      </div>

      {/* FORM */}

      <form onInvalid={validationHandler(setError)} onSubmit={submit}>

        <div className="cp-driver-modal-body">

          {error && <Notice>{t(error)}</Notice>}

          <fieldset disabled={saving || readOnly}>

            <div className="cp-driver-form-grid">

              <label className="cp-driver-field">
                <span>{t("Avtomobil *")}</span>

                {initial ? (
                  <input
                    value={initial.carName}
                    readOnly
                  />
                ) : (
                  <select
                    name="carId"
                    value={form.carId}
                    onChange={change}
                    required
                  >
                    <option value="">
                      {t("Avtomobil seçin")}
                    </option>

                    {cars.map(car => (
                      <option key={car.id} value={car.id}>
                        {car.title} ({String(car.id).slice(0, 8)})
                      </option>
                    ))}
                  </select>
                )}
              </label>

              <label className="cp-driver-field">
                <span>{t("Servis növü *")}</span>

                <select
                  name="type"
                  value={form.type}
                  onChange={changeType}
                  required
                >
                  {Object.entries(SERVICE_TYPES).map(
                    ([key, label]) => (
                      <option key={key} value={key}>
                        {t(label)}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="cp-driver-field">
                <span>{t("Servisin adı *")}</span>

                <input
                  name="title"
                  value={form.title}
                  onChange={change}
                  placeholder={t("Məsələn: Yağ və filtr dəyişimi")}
                  maxLength={150}
                  required
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Servis tarixi *")}</span>

                <input
                  type="date"
                  name="date"
                  value={form.date}
                  onChange={change}
                  max={getToday()}
                  required
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Servis zamanı yürüş (km)")}</span>

                <input
                  type="number"
                  name="mileage"
                  value={form.mileage}
                  onChange={change}
                  placeholder="120000"
                  min="0"
                  max="10000000"
                  step="1"
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Servis xərci (AZN)")}</span>

                <input
                  type="number"
                  name="cost"
                  value={form.cost}
                  onChange={change}
                  placeholder="85.00"
                  min="0"
                  max="1000000"
                  step="0.01"
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Növbəti servis kilometri")}</span>

                <input
                  type="number"
                  name="nextMileage"
                  value={form.nextMileage}
                  onChange={change}
                  placeholder="130000"
                  min="0"
                  max="10000000"
                  step="1"
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Növbəti servis tarixi")}</span>

                <input
                  type="date"
                  name="nextDate"
                  value={form.nextDate}
                  onChange={change}
                  min={form.date}
                />
              </label>

            </div>

            <label className="cp-driver-field cp-driver-notes">
              <span>{t("Servis mərkəzi / Usta")}</span>

              <input
                name="provider"
                value={form.provider}
                onChange={change}
                maxLength={200}
                placeholder={t("Servis mərkəzinin adı")}
              />
            </label>

            <label className="cp-driver-field cp-driver-notes">
              <span>{t("Əlavə qeydlər")}</span>

              <textarea
                name="notes"
                rows={4}
                value={form.notes}
                onChange={change}
                maxLength={2000}
                placeholder={t("Görülən işlər və dəyişdirilən ehtiyat hissələri...")}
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
