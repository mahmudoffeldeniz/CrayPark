import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CheckCircle2, AlertCircle, Loader2, Trash2, Undo2, X } from "lucide-react";
import axios from "axios";
import { BACKEND_ORIGIN } from "../services/apiOrigin";
import { t } from "../i18n";
import "./Feedback.css";

const FeedbackContext = createContext(null);

export function useFeedback() {
  return useContext(FeedbackContext);
}

// A form may emit an invalid event for every failing field on one submit.
export function validationHandler(report) {
  return event => {
    event.preventDefault();
    const field = event.target;
    if (field !== event.currentTarget.querySelector(":invalid:not(fieldset)")) return;
    const { validity } = field;
    const message = validity.valueMissing ? "Bu xananı doldurun."
      : validity.tooShort ? "Şifrə ən azı 8 simvoldan ibarət olmalıdır."
      : validity.stepMismatch ? "Məbləği və ya rəqəmi düzgün daxil edin."
      : "Daxil edilmiş dəyəri yoxlayın.";
    report(message);
    field.focus();
  };
}

export function Notice({ children, type = "error", onDismiss }) {
  const Icon = type === "error" ? AlertCircle : CheckCircle2;
  return (
    <div className={`cray-notice ${type}`} role={type === "error" ? "alert" : "status"}>
      <Icon size={21} aria-hidden="true" />
      <div>{children}</div>
      {onDismiss && (
        <button type="button" className="feedback-close" aria-label={t("Bağla")} onClick={onDismiss}>
          <X size={17} />
        </button>
      )}
    </div>
  );
}

function DeleteDialog({ request, finish }) {
  const dialog = useRef(null);
  const cancel = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    const element = dialog.current;
    element.showModal();
    cancel.current.focus();
    return () => element.close();
  }, []);

  function dismiss() {
    if (!pending) finish(null);
  }

  async function submit() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const response = await request.onDelete();
      finish(response);
    } catch (err) {
      setError(err.response?.data?.message || request.failure);
      setPending(false);
    }
  }

  return (
    <dialog
      className="cray-confirm"
      ref={dialog}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-item confirm-hint"
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}
    >
      <div className="confirm-panel">
        <button type="button" className="feedback-close" disabled={pending}
          onClick={dismiss} aria-label={t("Bağla")}>
          <X size={19} />
        </button>
        <div className="confirm-symbol"><Trash2 size={27} strokeWidth={1.7} /></div>
        <h2 id="confirm-title">{t(request.title)}</h2>
        <strong id="confirm-item">{request.detail}</strong>
        <p id="confirm-hint">{t(request.hint || "Silindikdən sonra 15 saniyə ərzində geri qaytara bilərsiniz.")}</p>
        {error && <Notice>{t(error)}</Notice>}
        <div className="confirm-actions">
          <button type="button" ref={cancel} onClick={dismiss} disabled={pending}>
            {t("Ləğv et")}
          </button>
          <button type="button" className="confirm-delete" onClick={submit} disabled={pending}>
            {pending ? <Loader2 size={17} /> : <Trash2 size={17} />}
            {t(pending ? "Silinir..." : "Sil")}
          </button>
        </div>
      </div>
    </dialog>
  );
}

const UNDO_MS = 15000;

function Toast({ item, dismiss, restored }) {
  const [seconds, setSeconds] = useState(UNDO_MS / 1000);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (busy) return;
    const remaining = item.deadline - Date.now();
    const timer = setTimeout(() => dismiss(item.id), Math.max(0, remaining));
    const tick = item.undo && setInterval(() => {
      setSeconds(Math.max(0, Math.ceil((item.deadline - Date.now()) / 1000)));
    }, 250);
    return () => {
      clearTimeout(timer);
      clearInterval(tick);
    };
  }, [item, busy, dismiss]);

  async function undo() {
    if (busy || Date.now() >= item.deadline) return;
    setBusy(true);
    try {
      await item.undo();
      restored(item);
    } catch (err) {
      setError(err.response?.data?.message || (item.scope === "settings" && err.message) || "Əməliyyatı geri qaytarmaq mümkün olmadı.");
      setBusy(false);
    }
  }

  return (
    <div className="cray-toast">
      <Notice type={error ? "error" : "success"} onDismiss={busy ? null : () => dismiss(item.id)}>
        {t(error || item.message)}
        {item.detail && <small className="toast-detail">{item.detail}</small>}
        {item.undo && (
          <button className="toast-undo" type="button" disabled={busy} onClick={undo}>
            {busy ? <Loader2 size={17} /> : <Undo2 size={17} />}
            {t("Geri qaytar")}
            <span aria-hidden="true">{seconds}s</span>
          </button>
        )}
      </Notice>
    </div>
  );
}

export default function FeedbackProvider({ children }) {
  const [request, setRequest] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [revision, setRevision] = useState(0);
  const nextId = useRef(0);

  const dismiss = useCallback(id => {
    setToasts(items => items.filter(item => item.id !== id));
  }, []);

  const clearScope = useCallback(scope => {
    setToasts(items => scope ? items.filter(item => item.scope !== scope) : []);
  }, []);

  function notify(message, { response, detail, undo, scope } = {}) {
    const token = response?.headers?.["x-undo-token"];
    if (token) {
      undo = () => axios.post(`${BACKEND_ORIGIN}/api/undo`, { token });
    }
    const item = {
      id: ++nextId.current, message, detail, undo, scope,
      deadline: Date.now() + (undo ? UNDO_MS : 4200),
    };
    setToasts(items => [item, ...items]);
  }

  function finish(response) {
    setRequest(null);
    if (response !== null && request.success) {
      notify(request.success, {
        response, detail: request.detail, undo: request.undo, scope: request.scope,
      });
    }
  }

  function restored(item) {
    dismiss(item.id);
    if (item.scope !== "expense-draft") setRevision(value => value + 1);
    notify("Əməliyyat geri qaytarıldı.", { detail: item.detail });
  }

  return (
    <FeedbackContext.Provider value={{ confirmDelete: setRequest, notify, clearScope, revision }}>
      {children}
      {request && <DeleteDialog request={request} finish={finish} />}
      <div className="cray-toast-stack">
        {toasts.map(item => (
          <Toast key={item.id} item={item} dismiss={dismiss} restored={restored} />
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}
