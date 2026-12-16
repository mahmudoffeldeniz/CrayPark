import { validationHandler, Notice, useFeedback } from "./Feedback";
import { t, amount } from "../i18n";
import { BACKEND_ORIGIN } from "../services/apiOrigin";

import React, { useState, useEffect } from 'react';
import axios from 'axios';

function parseExpenses(value) {
  if (!value) return [];

  try {
    const parsed =
      typeof value === 'string'
        ? JSON.parse(value)
        : value;

    if (Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Köhnə mətn formatındakı xərci qoruyuruq
  }

  return [
    {
      id: Date.now(),
      title: String(value),
      amount: 0,
      createdAt: new Date().toISOString()
    }
  ];
}

export default function AddCarModal({
  show,
  onClose,
  onSaved,
  initial
}) {
  const { confirmDelete, clearScope } = useFeedback();
  const [error, setError] = useState("");
  const [title, setTitle] = useState('');
  const [expenses, setExpenses] = useState([]);
  const [image, setImage] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setError("");
    setTitle(initial?.title || '');
    setExpenses(parseExpenses(initial?.expenses));
    setImage(null);
    return () => clearScope("expense-draft");
  }, [initial, show, clearScope]);

  const addExpense = () => {
    setExpenses(prev => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random()}`,
        title: '',
        amount: '',
        createdAt: ''
      }
    ]);
  };

  const updateExpense = (index, field, value) => {
    setExpenses(prev =>
      prev.map((expense, i) =>
        i === index
          ? { ...expense, [field]: value }
          : expense
      )
    );
  };

  const removeExpense = index => {
    if (saving) return;
    const expense = expenses[index];
    const next = expenses[index + 1];
    const remove = () => {
      setExpenses(prev => prev.filter((_, i) => i !== index));
    };
    if (!String(expense.title || "").trim() && !expense.amount) {
      remove();
      return;
    }
    confirmDelete({
      title: "Xərc silinsin?",
      detail: [expense.title, amount(expense.amount) + " AZN"].filter(Boolean).join(" · "),
      hint: "Xərc siyahıdan çıxarılacaq. Dəyişiklik yadda saxladıqdan sonra qüvvəyə minəcək.",
      success: "Xərc siyahıdan çıxarıldı.",
      scope: "expense-draft",
      onDelete: remove,
      undo: () => setExpenses(prev => {
        const restored = [...prev];
        const position = next ? prev.findIndex(item => item.id === next.id) : -1;
        restored.splice(position < 0 ? index : position, 0, expense);
        return restored;
      }),
    });
  };

  const total = expenses.reduce(
    (sum, expense) =>
      sum + (Number(expense.amount) || 0),
    0
  );

  const submit = async (e) => {
    e.preventDefault();

    if (saving) return;

    if (!title.trim()) {
      setError("Avtomobilin adını daxil edin!");
      return;
    }

    const invalidExpense = expenses.some(
      expense =>
        !String(expense.title || '').trim() ||
        String(expense.amount ?? '').trim() === '' ||
        !Number.isFinite(Number(expense.amount)) ||
        Number(expense.amount) < 0
    );

    if (invalidExpense) {
      setError("Xərcin adını və məbləğini düzgün daxil edin!");
      return;
    }

    const formattedExpenses = expenses.map(expense => ({
      ...expense,
      title: expense.title.trim(),
      amount: Number(expense.amount),
      createdAt:
        expense.createdAt || new Date().toISOString()
    }));

    const fd = new FormData();

    fd.append('title', title.trim());

    fd.append(
      'expenses',
      JSON.stringify(formattedExpenses)
    );

    if (image) {
      fd.append('image', image);
    }

    try {
      setSaving(true);

      let res;

      if (initial) {
        res = await axios.put(
          `${BACKEND_ORIGIN}/api/cars/${initial.id}`,
          fd
        );
      } else {
        res = await axios.post(
          `${BACKEND_ORIGIN}/api/cars`,
          fd
        );
      }

      onSaved(res);
      onClose();

    } catch (err) {
      setError(err.response?.data?.message || "Məlumat yadda saxlanılmadı!");
    } finally {
      setSaving(false);
    }
  };

  if (!show) return null;

  const inputStyle = {
    background: 'var(--cray-surface)',
    color: 'var(--cray-text)',
    border: '1px solid var(--cray-border)',
    borderRadius: '8px',
    padding: '12px'
  };

  return (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.8)',
        padding: '15px',
        zIndex: 9999
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '550px',
          maxHeight: '90vh',
          overflowY: 'auto',
          background: 'var(--cray-surface)',
          color: 'var(--cray-text)',
          border: '1px solid var(--cray-accent-border)',
          borderRadius: '16px',
          padding: '24px',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)'
        }}
      >
        <h4 style={{
          color: 'var(--cray-accent-text)',
          marginBottom: '24px'
        }}>
          {initial
            ? t("Avtomobili redaktə et")
            : t("Yeni avtomobil əlavə et")}
        </h4>

        <form onInvalid={validationHandler(setError)} onSubmit={submit}>
          {error && (
            <div className="car-form-feedback">
              <Notice onDismiss={() => setError("")}>{t(error)}</Notice>
            </div>
          )}

          <label>{t("Avtomobilin adı")}</label>

          <input
            className="form-control mt-2 mb-4"
            style={inputStyle}
            value={title}
            placeholder="Toyota Camry"
            onChange={e => setTitle(e.target.value)}
            required
          />

          <h5 style={{ color: 'var(--cray-accent-text)' }}>
            {t("Xərclər")}
          </h5>

          {expenses.map((expense, index) => (
            <div
              key={expense.id || index}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '8px',
                marginBottom: '12px',
                alignItems: 'center'
              }}
            >
              <input
                className="form-control"
                style={{
                  ...inputStyle,
                  flex: '2 1 120px',
                  minWidth: 0
                }}
                placeholder={t("Xərcin adı")}
                value={expense.title || ''}
                onChange={e =>
                  updateExpense(
                    index,
                    'title',
                    e.target.value
                  )
                }
                required
              />

              <input
                className="form-control"
                style={{
                  ...inputStyle,
                  flex: '1 1 80px',
                  minWidth: 0
                }}
                type="number"
                min="0"
                step="0.01"
                placeholder="AZN"
                value={expense.amount ?? ''}
                onChange={e =>
                  updateExpense(
                    index,
                    'amount',
                    e.target.value
                  )
                }
                required
              />

              <button
                type="button"
                className="btn btn-outline-danger"
                onClick={() => removeExpense(index)}
              >
                {t("Sil")}
              </button>
            </div>
          ))}

          <button
            type="button"
            onClick={addExpense}
            style={{
              width: '100%',
              padding: '12px',
              background: 'transparent',
              color: 'var(--cray-accent-text)',
              border: '1px dashed var(--cray-accent-border)',
              borderRadius: '8px',
              marginBottom: '20px',
              cursor: 'pointer'
            }}
          >
            {t("+ Xərc əlavə et")}
          </button>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            background: 'var(--cray-surface)',
            borderRadius: '10px',
            padding: '16px',
            marginBottom: '20px'
          }}>
            <span>{t("Ümumi xərc")}</span>

            <strong style={{
              color: 'var(--cray-accent-text)',
              fontSize: '20px'
            }}>
              {amount(total)} AZN
            </strong>
          </div>

          <label>{t("Avtomobilin şəkli")}</label>

          <input
            className="form-control mt-2 mb-4"
            style={inputStyle}
            type="file"
            accept="image/*"
            onChange={e =>
              setImage(e.target.files[0] || null)
            }
          />

          <div style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: '10px'
          }}>
            <button
              className="btn btn-outline-secondary"
              type="button"
              onClick={onClose}
              disabled={saving}
            >
              {t("Bağla")}
            </button>

            <button
              type="submit"
              disabled={saving}
              style={{
                background: 'var(--cray-accent)',
                color: 'var(--cray-navy)',
                fontWeight: 'bold',
                padding: '10px 24px',
                border: 'none',
                borderRadius: '8px'
              }}
            >
              {saving ? t("Saxlanılır...") : t("Yadda saxla")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
