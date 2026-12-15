import { Notice } from "./Feedback";
import { t } from "../i18n";
import { BACKEND_ORIGIN } from "../services/apiOrigin";
import React, { useEffect, useState } from 'react';
import axios from 'axios';

export default function LoginModal({ show, onClose, onLogged }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState("");
  useEffect(() => { setError(""); }, [show]);

  if (!show) return null;
  const submit = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post(`${BACKEND_ORIGIN}/api/auth/login`, { email, password });
      onLogged(res.data);
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Error");
    }
  };
  return (
    <div className="modal-backdrop" style={{position:'fixed', inset:0, display:'flex', alignItems:'center', justifyContent:'center'}}>
      <div className="card p-3" style={{width:320}}>
        <h5>{t("Login")}</h5>
        <form onSubmit={submit}>
          {error && <Notice>{t(error)}</Notice>}
          <input className="form-control my-2" placeholder={t("Email")} value={email} onChange={e=>setEmail(e.target.value)} />
          <input className="form-control my-2" placeholder={t("Password")} type="password" value={password} onChange={e=>setPassword(e.target.value)} />
          <div className="d-flex justify-content-end">
            <button className="btn btn-secondary me-2" type="button" onClick={onClose}>{t("Close")}</button>
            <button className="btn btn-primary" type="submit">{t("Login")}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
