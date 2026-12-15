import { useFeedback } from "../components/Feedback";
import { t, countLabel, locale, amount, calendarDate } from "../i18n";
import { BACKEND_ORIGIN } from "../services/apiOrigin";

import React, { useEffect, useState } from "react";
import axios from "axios";

import {
  Wallet,
  TrendingUp,
  CalendarDays,
  CircleCheck,
  AlertCircle,
  Plus,
  Search,
  Pencil,
  Trash2,
  LockKeyhole,
  RotateCcw,
  Receipt,
} from "lucide-react";

import AddIncomeModal from "../components/AddIncomeModal";

import "./Drivers.css";
import "./Expenses.css";
import "./Income.css";

const API_URL = `${BACKEND_ORIGIN}/api`;

function getToday() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Baku",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

function money(value) {
  return amount(value) + " AZN";
}

function total(items, field) {
  return items.reduce(
    (sum, item) =>
      sum + Math.round(Number(item[field] || 0) * 100),
    0
  ) / 100;
}

const statusLabels = {
  paid: "Ödənilib",
  partial: "Qismən ödənilib",
  unpaid: "Ödənilməyib",
};

export default function Income({
  cars = [],
  user,
  token,
  onLogin,
  onNavigate,
}) {
  const [payments, setPayments] = useState([]);
  const [drivers, setDrivers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [query, setQuery] = useState("");
  const [driverFilter, setDriverFilter] = useState("all");
  const [carFilter, setCarFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [month, setMonth] = useState(
    getToday().slice(0, 7)
  );

  const [day, setDay] = useState("");

  const [modal, setModal] = useState(null);
  const { confirmDelete, notify, revision } = useFeedback();
  const [reload, setReload] = useState(0);

  const userId = user?.id;

  const config = {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };

  // FETCH PAYMENTS AND DRIVERS

  useEffect(() => {
    if (!userId || !token) {
      setPayments([]);
      setDrivers([]);
      setModal(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const requestConfig = {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    };

    setLoading(true);
    setLoadError("");

    Promise.all([
      axios.get(`${API_URL}/income`, requestConfig),
      axios.get(`${API_URL}/drivers`, requestConfig),
    ])
      .then(([incomeResponse, driverResponse]) => {
        if (controller.signal.aborted) return;

        setPayments(
          Array.isArray(incomeResponse.data)
            ? incomeResponse.data
            : []
        );

        setDrivers(
          Array.isArray(driverResponse.data)
            ? driverResponse.data
            : []
        );
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setLoadError(
            err.response?.data?.message ||
            "Məlumatlar yüklənmədi."
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  }, [userId, token, reload, revision]);

  // CREATE OR UPDATE PAYMENT

  const handleSave = async form => {

    const id = modal?.payment?.id;

    const response = id
      ? await axios.put(
          `${API_URL}/income/${id}`,
          {
            expectedAmount: form.expectedAmount,
            paidAmount: form.paidAmount,
            notes: form.notes,
          },
          config
        )
      : await axios.post(
          `${API_URL}/income`,
          form,
          config
        );

    setPayments(prev =>
      id
        ? prev.map(item =>
            item.id === id ? response.data : item
          )
        : [response.data, ...prev]
    );

    // Yeni ödənişin cədvəldə görünməsini təmin et.
    setMonth(response.data.date.slice(0, 7));
    setDay("");
    setDriverFilter("all");
    setCarFilter("all");
    setStatusFilter("all");
    setQuery("");
    notify(id ? "Dəyişikliklər yadda saxlanıldı." : "Ödəniş əlavə edildi.", {
      response, detail: `${response.data.driverName} · ${calendarDate(response.data.date)}`,
    });
  };

  // DELETE PAYMENT

  const handleDelete = payment => {
    confirmDelete({
      title: "Ödəniş silinsin?",
      detail: `${payment.driverName} · ${calendarDate(payment.date)} · ${money(payment.paidAmount)}`,
      success: "Ödəniş silindi.",
      failure: "Ödənişi silmək mümkün olmadı.",
      onDelete: async () => {
        const response = await axios.delete(
          `${API_URL}/income/${payment.id}`,
          config
        );

        setPayments(prev =>
          prev.filter(item => item.id !== payment.id)
        );
        return response;
      },
    });
  };

  // HISTORICAL DRIVERS AND CARS

  const driverOptions = new Map(
    payments.map(item => [
      item.driverId,
      item.driverName,
    ])
  );

  drivers.forEach(driver => {
    driverOptions.set(
      driver.id,
      `${driver.firstName} ${driver.lastName}`
    );
  });

  const carOptions = new Map(
    payments
      .filter(item => item.carId)
      .map(item => [
        item.carId,
        item.carName,
      ])
  );

  cars
    .filter(car => car.ownerId === userId)
    .forEach(car => {
      carOptions.set(car.id, car.title);
    });

  // FILTER PAYMENTS

  const filtered = payments
    .filter(payment => {
      const searchText = [
        payment.driverName,
        payment.carName,
        payment.notes,
      ]
        .join(" ")
        .toLocaleLowerCase(locale());

      return (
        searchText.includes(
          query.trim().toLocaleLowerCase(locale())
        ) &&

        (!month ||
          payment.date.startsWith(month)) &&

        (!day ||
          payment.date === day) &&

        (driverFilter === "all" ||
          payment.driverId === driverFilter) &&

        (carFilter === "all" ||
          (carFilter === "unassigned"
            ? !payment.carId
            : payment.carId === carFilter)) &&

        (statusFilter === "all" ||
          payment.status === statusFilter)
      );
    })
    .sort((a, b) =>
      b.date.localeCompare(a.date) ||
      b.createdAt.localeCompare(a.createdAt)
    );

  // FINANCIAL STATISTICS

  const stats = [
    {
      title: t("Ümumi plan"),
      value: money(total(filtered, "expectedAmount")),
      icon: CalendarDays,
      color: "gold",
    },
    {
      title: t("Faktiki gəlir"),
      value: money(total(filtered, "paidAmount")),
      icon: TrendingUp,
      color: "green",
    },
    {
      title: t("Qalıq borc"),
      value: money(total(filtered, "debt")),
      icon: AlertCircle,
      color: "red",
    },
    {
      title: t("Artıq ödəniş"),
      value: money(total(filtered, "overpayment")),
      icon: CircleCheck,
      color: "blue",
    },
  ];

  const todayIncome = total(
    payments.filter(item => item.date === getToday()),
    "paidAmount"
  );

  const monthlyIncome = total(
    payments.filter(item =>
      item.date.startsWith(getToday().slice(0, 7))
    ),
    "paidAmount"
  );

  const resetFilters = () => {
    setQuery("");
    setMonth(getToday().slice(0, 7));
    setDay("");
    setDriverFilter("all");
    setCarFilter("all");
    setStatusFilter("all");
  };

  // GUEST VIEW

  if (!userId || !token) {
    return (
      <div className="cray-page">

        <div className="cray-page-heading">
          <div>
            <span className="cray-eyebrow">
              {t("INCOME MANAGEMENT")}
            </span>

            <h1>{t("Gəlirlər")}</h1>
          </div>
        </div>

        <div className="cray-coming-soon">

          <div className="cray-coming-icon">
            <LockKeyhole size={42} />
          </div>

          <h2>{t("Giriş tələb olunur")}</h2>

          <p>
            {t("Maliyyə məlumatlarına baxmaq üçün sistemə daxil olun.")}
          </p>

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
    <div className="cray-page cp-income-page">

      {/* HEADER */}

      <div className="cray-page-heading">

        <div>
          <span className="cray-eyebrow">
            {t("INCOME MANAGEMENT")}
          </span>

          <h1>{t("Gəlirlər")}</h1>

          <p>
            {t("Gündəlik planları, ödənişləri və sürücü borclarını idarə edin.")}
          </p>
        </div>

        <button
          className="cray-primary-button"
          disabled={
            loading ||
            Boolean(loadError) ||
            drivers.length === 0
          }
          onClick={() =>
            setModal({ payment: null })
          }
        >
          <Plus size={20} />
          {t("Ödəniş əlavə et")}
        </button>

      </div>

      {/* DAILY AND MONTHLY INCOME */}

      <div className="cp-income-overview">

        <div className="cp-income-overview-item">

          <Wallet size={27} />

          <div>
            <span>{t("Bugünkü qeydə alınmış gəlir")}</span>

            <strong>
              {loading || loadError
                ? "—"
                : money(todayIncome)}
            </strong>
          </div>

        </div>

        <div className="cp-income-overview-item">

          <TrendingUp size={27} />

          <div>
            <span>{t("Bu ayın qeydə alınmış gəliri")}</span>

            <strong>
              {loading || loadError
                ? "—"
                : money(monthlyIncome)}
            </strong>
          </div>

        </div>

      </div>

      {/* STATISTICS */}

      <div className="cray-stats-grid">

        {stats.map(({ title, value, icon: Icon, color }) => (
          <div className="cray-stat-card" key={title}>

            <div className="cray-stat-top">

              <span>{title}</span>

              <div className={`cp-income-stat-icon ${color}`}>
                <Icon size={23} />
              </div>

            </div>

            <h2>
              {loading || loadError ? "—" : value}
            </h2>

            <p>{t("Seçilmiş qeydlər üzrə")}</p>

          </div>
        ))}

      </div>

      {/* NO DRIVERS */}

      {!loading && !loadError && drivers.length === 0 && (
        <div className="cp-income-notice">

          <AlertCircle size={20} />

          <span>
            {t("Ödəniş əlavə etmək üçün əvvəlcə sürücü yaratmalısınız.")}
          </span>

          <button
            className="cray-secondary-button"
            onClick={() => onNavigate("drivers")}
          >
            {t("Sürücülər bölməsi")}
          </button>

        </div>
      )}

      {/* FILTERS */}

      <div className="cp-expense-toolbar">

        <label className="cp-expense-search">
          <Search size={19} />

          <input
            type="search"
            placeholder={t("Sürücü və ya avtomobil axtar...")}
            value={query}
            onChange={e => setQuery(e.target.value)}
            aria-label={t("Ödəniş axtar")}
          />
        </label>

        <select
          value={driverFilter}
          onChange={e => setDriverFilter(e.target.value)}
          aria-label={t("Sürücü filtri")}
        >
          <option value="all">{t("Bütün sürücülər")}</option>

          {Array.from(driverOptions).map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>

        <select
          value={carFilter}
          onChange={e => setCarFilter(e.target.value)}
          aria-label={t("Avtomobil filtri")}
        >
          <option value="all">{t("Bütün avtomobillər")}</option>
          <option value="unassigned">{t("Təyin edilməyib")}</option>

          {Array.from(carOptions).map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          aria-label={t("Status filtri")}
        >
          <option value="all">{t("Bütün statuslar")}</option>
          <option value="paid">{t("Ödənilib")}</option>
          <option value="partial">{t("Qismən ödənilib")}</option>
          <option value="unpaid">{t("Ödənilməyib")}</option>
        </select>

        <label className="cp-income-date-filter">
          <span>{t("Ay")}</span>

          <input
            type="month"
            value={month}
            onChange={e => {
              setMonth(e.target.value);
              setDay("");
            }}
          />
        </label>

        <label className="cp-income-date-filter">
          <span>{t("Gün")}</span>

          <input
            type="date"
            value={day}
            onChange={e => {
              setDay(e.target.value);

              if (e.target.value) {
                setMonth(e.target.value.slice(0, 7));
              }
            }}
          />
        </label>

        <button
          className="cray-secondary-button"
          onClick={() => {
            setMonth("");
            setDay("");
          }}
        >
          {t("Bütün tarixlər")}
        </button>

        <button
          className="cp-expense-reset"
          onClick={resetFilters}
          title={t("Filtrləri sıfırla")}
          aria-label={t("Filtrləri sıfırla")}
        >
          <RotateCcw size={18} />
        </button>

      </div>

      {loading && (
        <div className="cray-loading">
          {t("Ödənişlər yüklənir...")}
        </div>
      )}

      {loadError && (
        <div className="cray-error" role="alert">
          <span>{t(loadError)}</span>

          <button onClick={() => setReload(n => n + 1)}>
            {t("Yenidən yoxla")}
          </button>
        </div>
      )}

      {/* PAYMENTS TABLE */}

      {!loading && !loadError && filtered.length > 0 && (
        <>

          <div className="cp-expense-summary">
            <span>{countLabel("ödəniş qeydi", filtered.length)}</span>

            <div>
              {t("Ümumi gəlir:")}
              <strong className="cp-income-green">
                {money(total(filtered, "paidAmount"))}
              </strong>
            </div>
          </div>

          <div className="cray-content-panel">

            <div className="cray-table-wrapper">

              <table className="cray-table cp-income-table">

                <thead>
                  <tr>
                    <th>№</th>
                    <th>{t("Sürücü")}</th>
                    <th>{t("Avtomobil")}</th>
                    <th>{t("Tarix")}</th>
                    <th>{t("Plan")}</th>
                    <th>{t("Ödəniş")}</th>
                    <th>{t("Borc")}</th>
                    <th>{t("Status")}</th>
                    <th>{t("Əməliyyatlar")}</th>
                  </tr>
                </thead>

                <tbody>

                  {filtered.map((payment, index) => (
                    <tr key={payment.id}>

                      <td>{index + 1}</td>

                      <td>
                        <strong>{payment.driverName}</strong>
                      </td>

                      <td>{payment.carName}</td>

                      <td>
                        {calendarDate(payment.date)}
                      </td>

                      <td>
                        {money(payment.expectedAmount)}
                      </td>

                      <td className="cp-income-green">
                        {money(payment.paidAmount)}
                      </td>

                      <td className={
                        payment.debt > 0
                          ? "cp-income-debt"
                          : ""
                      }>
                        {money(payment.debt)}
                      </td>

                      <td>
                        <span className={
                          `cp-income-status ${payment.status}`
                        }>
                          <span />
                          {t(statusLabels[payment.status])}
                        </span>
                      </td>

                      <td>

                        <div className="cp-driver-actions">

                          <button
                            className="edit"
                            title={t("Redaktə et")}
                            aria-label={t("Redaktə et")}
                            onClick={() =>
                              setModal({ payment })
                            }
                          >
                            <Pencil size={17} />
                          </button>

                          <button
                            className="delete"
                            title={t("Sil")}
                            aria-label={t("Sil")}
                            onClick={() =>
                              handleDelete(payment)
                            }
                          >
                            <Trash2 size={17} />
                          </button>

                        </div>

                      </td>

                    </tr>
                  ))}

                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* EMPTY STATE */}

      {!loading && !loadError && filtered.length === 0 && (
        <div className="cray-empty">

          <Receipt size={45} />

          <h3>
            {payments.length === 0
              ? t("Ödəniş mövcud deyil")
              : t("Nəticə tapılmadı")}
          </h3>

          <p>
            {payments.length === 0
              ? t("İlk sürücü ödənişini əlavə edin.")
              : t("Seçilmiş filtrlərə uyğun ödəniş yoxdur.")}
          </p>

          {drivers.length > 0 && payments.length === 0 ? (
            <button
              className="cray-primary-button"
              onClick={() => setModal({ payment: null })}
            >
              <Plus size={18} />
              {t("Ödəniş əlavə et")}
            </button>
          ) : (
            <button
              className="cray-secondary-button"
              onClick={resetFilters}
            >
              {t("Filtrləri sıfırla")}
            </button>
          )}

        </div>
      )}

      {/* MODAL */}

      {modal && (
        <AddIncomeModal
          key={modal.payment?.id || "new"}
          initial={modal.payment}
          drivers={drivers}
          cars={cars}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}

    </div>
  );
}
