import { validationHandler, Notice } from "./Feedback";
import { t, amount } from "../i18n";

import React, { useEffect, useRef, useState } from "react";
import { X, Wallet, Save } from "lucide-react";

function today() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Baku",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export default function AddIncomeModal({
  initial,
  drivers = [],
  cars = [],
  onClose,
  onSave,
}) {
  const dialogRef = useRef(null);

  const [form, setForm] = useState({
    driverId: initial?.driverId || "",
    date: initial?.date || today(),
    expectedAmount: initial?.expectedAmount ?? "",
    paidAmount: initial?.paidAmount ?? "",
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

  const selectedDriver = drivers.find(
    driver => driver.id === form.driverId
  );

  const assignedCar = cars.find(
    car => car.id === selectedDriver?.carId
  );

  const expected = Math.round(
    Number(form.expectedAmount || 0) * 100
  );

  const paid = Math.round(
    Number(form.paidAmount || 0) * 100
  );

  const debt = Math.max(0, expected - paid) / 100;
  const overpayment = Math.max(0, paid - expected) / 100;

  const change = e => {
    const { name, value } = e.target;

    setForm(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const changeDriver = e => {
    const driver = drivers.find(
      item => item.id === e.target.value
    );

    setForm(prev => ({
      ...prev,
      driverId: e.target.value,
      expectedAmount: driver?.dailyPlan ?? "",
    }));
  };

  const submit = async e => {
    e.preventDefault();

    if (saving) return;

    setSaving(true);
    setError("");

    try {
      await onSave({
        ...form,
        expectedAmount: Number(form.expectedAmount),
        paidAmount: Number(form.paidAmount),
      });

      onClose();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Ödəniş yadda saxlanılmadı."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="cp-driver-modal"
      onCancel={e => {
        e.preventDefault();
        if (!saving) onClose();
      }}
      aria-labelledby="income-modal-title"
    >
      <div className="cp-driver-modal-header">
        <div className="cp-driver-modal-heading">
          <Wallet size={24} />

          <h2 id="income-modal-title">
            {initial
              ? t("Ödənişi redaktə et")
              : t("Yeni ödəniş əlavə et")}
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

      <form onInvalid={validationHandler(setError)} onSubmit={submit}>
        <div className="cp-driver-modal-body">

          {error && <Notice>{t(error)}</Notice>}

          <fieldset disabled={saving}>

            <div className="cp-driver-form-grid">

              <label className="cp-driver-field">
                <span>{t("Sürücü *")}</span>

                {initial ? (
                  <input
                    value={initial.driverName}
                    readOnly
                  />
                ) : (
                  <select
                    name="driverId"
                    value={form.driverId}
                    onChange={changeDriver}
                    required
                  >
                    <option value="">
                      {t("Sürücü seçin")}
                    </option>

                    {drivers.map(driver => (
                      <option
                        key={driver.id}
                        value={driver.id}
                      >
                        {driver.firstName} {driver.lastName}
                        {driver.status === "passive"
                          ? t(" (Passiv)")
                          : ""}
                      </option>
                    ))}
                  </select>
                )}
              </label>

              <label className="cp-driver-field">
                <span>{t("Avtomobil")}</span>

                <input
                  value={
                    initial
                      ? initial.carName
                      : assignedCar?.title || t("Təyin edilməyib")
                  }
                  readOnly
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Ödəniş tarixi *")}</span>

                <input
                  type="date"
                  name="date"
                  value={form.date}
                  min={selectedDriver?.startDate || undefined}
                  max={today()}
                  onChange={change}
                  readOnly={Boolean(initial)}
                  required
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Gündəlik plan (AZN) *")}</span>

                <input
                  type="number"
                  name="expectedAmount"
                  min="0"
                  max="1000000"
                  step="0.01"
                  value={form.expectedAmount}
                  onChange={change}
                  required
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Ödənilmiş məbləğ (AZN) *")}</span>

                <input
                  type="number"
                  name="paidAmount"
                  min="0"
                  max="1000000"
                  step="0.01"
                  value={form.paidAmount}
                  onChange={change}
                  placeholder="0.00"
                  required
                />
              </label>

              <label className="cp-driver-field">
                <span>{t("Qalıq borc (AZN)")}</span>

                <input
                  className="cp-income-debt"
                  value={amount(debt)}
                  readOnly
                />
              </label>

            </div>

            <div className="cp-income-calculation">

              <div>
                <span>{t("Artıq ödəniş")}</span>
                <strong className="cp-income-green">
                  {amount(overpayment)} AZN
                </strong>
              </div>

              <div>
                <span>{t("Ödəniş statusu")}</span>

                <strong
                  className={
                    paid >= expected
                      ? "cp-income-green"
                      : "cp-income-debt"
                  }
                >
                  {form.expectedAmount === "" ||
                   form.paidAmount === ""
                    ? t("Məbləğ daxil edin")
                    : paid >= expected
                      ? t("Tam ödənilib")
                      : paid === 0
                        ? t("Ödənilməyib")
                        : t("Qismən ödənilib")}
                </strong>
              </div>

            </div>

            <label className="cp-driver-field cp-driver-notes">
              <span>{t("Əlavə qeydlər")}</span>

              <textarea
                name="notes"
                rows={3}
                maxLength={2000}
                value={form.notes}
                onChange={change}
                placeholder={t("Ödəniş haqqında qeydlər...")}
              />
            </label>

          </fieldset>
        </div>

        <div className="cp-driver-modal-footer">

          <button
            type="button"
            className="cray-secondary-button"
            onClick={onClose}
            disabled={saving}
          >
            {t("Bağla")}
          </button>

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

        </div>
      </form>
    </dialog>
  );
}
