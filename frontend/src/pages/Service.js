import { useFeedback } from "../components/Feedback";
import { t, countLabel, locale, amount, calendarDate } from "../i18n";
import { BACKEND_ORIGIN } from "../services/apiOrigin";

import React, { useEffect, useState } from "react";
import axios from "axios";

import {
  Wrench,
  Clock,
  AlertTriangle,
  Wallet,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
  CarFront,
  CalendarDays,
  Gauge,
  LockKeyhole,
  RotateCcw,
} from "lucide-react";

import AddServiceModal, {
  SERVICE_TYPES,
  getToday,
} from "../components/AddServiceModal";

import "./Drivers.css";
import "./Expenses.css";
import "./Service.css";
import { getServiceSettings } from "../utils/servicePreferences";
const API_URL = `${BACKEND_ORIGIN}/api/service`;

// =====================================
// HELPERS
// =====================================

function money(value) {
  return amount(value) + " AZN";
}

function kilometers(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "—";
  }

  return Number(value).toLocaleString(locale()) + " km";
}

function formatDate(value) {
  if (!value) return "—";

  return calendarDate(value);
}

function sortRecords(a, b) {
  return (
    b.date.localeCompare(a.date) ||
    b.createdAt.localeCompare(a.createdAt)
  );
}

function daysUntil(date, today) {
  if (!date) return null;

  const target = Date.parse(`${date}T00:00:00Z`);
  const current = Date.parse(`${today}T00:00:00Z`);

  return Math.round(
    (target - current) / 86400000
  );
}

// =====================================
// SERVICE REMINDERS
// =====================================

function getReminders(records, cars, settings) {
      const latestByType = new Map();
  const latestMileage = new Map();

  const availableCars = new Set(
    cars.map(car => car.id)
  );

  const sorted = [...records].sort(sortRecords);

  // Hər avtomobilin son məlum yürüşü
  // və hər servis növünün son qeydi.

  sorted.forEach(record => {
    if (!availableCars.has(record.carId)) return;

    if (
      !latestMileage.has(record.carId) &&
      record.mileage !== null &&
      record.mileage !== undefined
    ) {
      latestMileage.set(
        record.carId,
        Number(record.mileage)
      );
    }

    const key = `${record.carId}:${record.type}`;

    if (!latestByType.has(key)) {
      latestByType.set(key, record);
    }
  });

  const reminders = [];

  latestByType.forEach(record => {
    const hasNextDate = Boolean(record.nextDate);

    const hasNextMileage =
      record.nextMileage !== null &&
      record.nextMileage !== undefined;

    if (!hasNextDate && !hasNextMileage) return;

    const daysLeft = daysUntil(
      record.nextDate,
      getToday()
    );

    const currentMileage = latestMileage.get(
      record.carId
    );

    const kmLeft =
      hasNextMileage && currentMileage !== undefined
        ? Number(record.nextMileage) - currentMileage
        : null;

    let status = "normal";

    if (
      (daysLeft !== null && daysLeft <= 0) ||
      (kmLeft !== null && kmLeft <= 0)
    ) {
      status = "overdue";
    } else if (
      (daysLeft !== null && daysLeft <= settings.reminderDays) ||
      (kmLeft !== null && kmLeft <= settings.reminderKm)
    ) {
      status = "soon";
    } else if (
      hasNextMileage &&
      currentMileage === undefined
    ) {
      status = "unknown";
    }

    reminders.push({
      ...record,
      currentMileage,
      daysLeft,
      kmLeft,
      reminderStatus: status,
    });
  });

  const priority = {
    overdue: 0,
    soon: 1,
    unknown: 2,
    normal: 3,
  };

  return reminders.sort((a, b) =>
    priority[a.reminderStatus] -
    priority[b.reminderStatus] ||
    (a.daysLeft ?? Infinity) -
    (b.daysLeft ?? Infinity) ||
    (a.kmLeft ?? Infinity) -
    (b.kmLeft ?? Infinity)
  );
}

const reminderLabels = {
  normal: "Normal",
  soon: "Vaxtı yaxınlaşır",
  overdue: "Vaxtı çatıb / gecikib",
  unknown: "Yürüş məlum deyil",
};

// =====================================
// SERVICE PAGE
// =====================================

export default function Service({
  cars = [],
  user,
  token,
  onLogin,
  onNavigate,
}) {
  const [records, setRecords] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [query, setQuery] = useState("");
  const [carFilter, setCarFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("");

  const [activeTab, setActiveTab] = useState("history");

  const [modal, setModal] = useState(null);
  const { confirmDelete, notify, revision } = useFeedback();
  const [reload, setReload] = useState(0);

  const userId = user?.id;

  const authConfig = {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };

  const ownedCars = cars.filter(
    car => car.ownerId === userId
  );

  // =====================================
  // FETCH SERVICE RECORDS
  // =====================================

  useEffect(() => {
    if (!userId || !token) {
      setRecords([]);
      setModal(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setError("");

    axios.get(API_URL, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    })
      .then(res => {
        if (!controller.signal.aborted) {
          setRecords(
            Array.isArray(res.data) ? res.data : []
          );
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
            "Servis məlumatları yüklənmədi."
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

  // =====================================
  // SAVE RECORD
  // =====================================

  const handleSave = async form => {

    const id = modal?.record?.id;

    const response = id
      ? await axios.put(
          `${API_URL}/${id}`,
          form,
          authConfig
        )
      : await axios.post(
          API_URL,
          form,
          authConfig
        );

    setRecords(prev =>
      id
        ? prev.map(record =>
            record.id === id
              ? response.data
              : record
          )
        : [response.data, ...prev]
    );

    setActiveTab("history");
    resetFilters();
    notify(id ? "Dəyişikliklər yadda saxlanıldı." : "Servis qeydi əlavə edildi.", {
      response, detail: `${response.data.carName} · ${response.data.title}`,
    });
  };

  // =====================================
  // DELETE RECORD
  // =====================================

  const handleDelete = record => {
    confirmDelete({
      title: "Servis qeydi silinsin?",
      detail: `${record.carName} · ${record.title}`,
      success: "Servis qeydi silindi.",
      failure: "Servis qeydini silmək mümkün olmadı.",
      onDelete: async () => {
        const response = await axios.delete(
          `${API_URL}/${record.id}`,
          authConfig
        );

        setRecords(prev =>
          prev.filter(item => item.id !== record.id)
        );
        return response;
      },
    });
  };

  // =====================================
  // STATISTICS
  // =====================================

  const reminders = getReminders(
    records,
    ownedCars,
    getServiceSettings(userId)
  );

  const upcoming = reminders.filter(
    item => item.reminderStatus === "soon"
  );

  const overdue = reminders.filter(
    item => item.reminderStatus === "overdue"
  );

  const totalCost = records.reduce(
    (sum, record) =>
      sum + Math.round(Number(record.cost || 0) * 100),
    0
  ) / 100;

  const stats = [
    {
      title: t("Ümumi servis qeydləri"),
      value: records.length,
      icon: Wrench,
      color: "gold",
    },
    {
      title: t("Vaxtı yaxınlaşan"),
      value: upcoming.length,
      icon: Clock,
      color: "yellow",
    },
    {
      title: t("Vaxtı çatıb / gecikib"),
      value: overdue.length,
      icon: AlertTriangle,
      color: "red",
    },
    {
      title: t("Ümumi servis xərcləri"),
      value: money(totalCost),
      icon: Wallet,
      color: "green",
    },
  ];

  // =====================================
  // FILTERS
  // =====================================

  const carOptions = new Map(
    records.map(record => [
      record.carId,
      record.carName,
    ])
  );

  ownedCars.forEach(car => {
    carOptions.set(car.id, car.title);
  });

  const matchesFilters = record => {
    const text = [
      record.carName,
      record.title,
      t(SERVICE_TYPES[record.type]),
      record.provider,
      record.notes,
    ]
      .join(" ")
      .toLocaleLowerCase(locale());

    return (
      text.includes(
        query.trim().toLocaleLowerCase(locale())
      ) &&

      (carFilter === "all" ||
        record.carId === carFilter) &&

      (typeFilter === "all" ||
        record.type === typeFilter)
    );
  };

  const filteredRecords = records
    .filter(record =>
      matchesFilters(record) &&
      (!monthFilter ||
        record.date.startsWith(monthFilter))
    )
    .sort(sortRecords);

  const filteredReminders = reminders.filter(
    matchesFilters
  );

  const filteredTotal = filteredRecords.reduce(
    (sum, record) =>
      sum + Math.round(Number(record.cost || 0) * 100),
    0
  ) / 100;

  const resetFilters = () => {
    setQuery("");
    setCarFilter("all");
    setTypeFilter("all");
    setMonthFilter("");
  };

  // =====================================
  // GUEST VIEW
  // =====================================

  if (!userId || !token) {
    return (
      <div className="cray-page">

        <div className="cray-page-heading">
          <div>
            <span className="cray-eyebrow">
              {t("SERVICE & MAINTENANCE")}
            </span>

            <h1>{t("Servis və təmir")}</h1>
          </div>
        </div>

        <div className="cray-coming-soon">

          <div className="cray-coming-icon">
            <LockKeyhole size={42} />
          </div>

          <h2>{t("Giriş tələb olunur")}</h2>

          <p>
            {t("Servis məlumatlarına baxmaq üçün sistemə daxil olun.")}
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

  // =====================================
  // PAGE CONTENT
  // =====================================

  return (
    <div className="cray-page cp-service-page">

      {/* HEADER */}

      <div className="cray-page-heading">

        <div>
          <span className="cray-eyebrow">
            {t("SERVICE & MAINTENANCE")}
          </span>

          <h1>{t("Servis və təmir")}</h1>

          <p>
            {t("Avtomobillərin texniki vəziyyətini və servis tarixçəsini idarə edin.")}
          </p>
        </div>

        <button
          className="cray-primary-button"
          disabled={
            loading ||
            Boolean(error) ||
            ownedCars.length === 0
          }
          onClick={() =>
            setModal({
              mode: "add",
              record: null,
            })
          }
        >
          <Plus size={20} />
          {t("Servis əlavə et")}
        </button>

      </div>

      {/* STATISTICS */}

      <div className="cray-stats-grid">

        {stats.map(
          ({ title, value, icon: Icon, color }) => (

            <div className="cray-stat-card" key={title}>

              <div className="cray-stat-top">

                <span>{title}</span>

                <div className={`cp-service-stat-icon ${color}`}>
                  <Icon size={23} />
                </div>

              </div>

              <h2>
                {loading || error ? "—" : value}
              </h2>

            </div>

          )
        )}

      </div>

      {/* ALERT */}

      {!loading && !error && overdue.length > 0 && (
        <div className="cp-service-alert">

          <AlertTriangle size={24} />

          <div>
            <strong>
              {countLabel("texniki xidmətin vaxtı çatıb!", overdue.length)}
            </strong>

            <p>
              {t("Avtomobillərin növbəti servis tarixlərini və yürüşünü yoxlayın.")}
            </p>
          </div>

          <button
            className="cray-secondary-button"
            onClick={() => {
              resetFilters();
              setActiveTab("reminders");
            }}
          >
            {t("Bildirişlərə bax")}
          </button>

        </div>
      )}

      {!loading && !error && ownedCars.length === 0 && (
        <div className="cp-service-alert">

          <CarFront size={24} />

          <div>
            <strong>{t("Avtomobil mövcud deyil")}</strong>

            <p>
              {t("Servis əlavə etmək üçün əvvəlcə avtomobil yaratmalısınız.")}
            </p>
          </div>

          <button
            className="cray-secondary-button"
            onClick={() => onNavigate("cars")}
          >
            {t("Avtomobillər")}
          </button>

        </div>
      )}

      {/* TABS */}

      <div className="cp-service-tabs">

        <button
          className={
            activeTab === "history" ? "active" : ""
          }
          onClick={() => setActiveTab("history")}
        >
          <Wrench size={18} />

          {t("Servis tarixçəsi")}

          <span>{records.length}</span>
        </button>

        <button
          className={
            activeTab === "reminders" ? "active" : ""
          }
          onClick={() => setActiveTab("reminders")}
        >
          <Clock size={18} />

          {t("Növbəti servislər")}

          <span>{reminders.length}</span>
        </button>

      </div>

      {/* FILTERS */}

      <div className="cp-expense-toolbar">

        <label className="cp-expense-search">

          <Search size={19} />

          <input
            type="search"
            placeholder={t("Servis və ya avtomobil axtar...")}
            aria-label={t("Servis axtar")}
            value={query}
            onChange={e => setQuery(e.target.value)}
          />

        </label>

        <select
          aria-label={t("Avtomobil filtri")}
          value={carFilter}
          onChange={e => setCarFilter(e.target.value)}
        >
          <option value="all">
            {t("Bütün avtomobillər")}
          </option>

          {Array.from(carOptions).map(([id, name]) => (
            <option key={id} value={id}>
              {name} ({String(id).slice(0, 8)})
            </option>
          ))}
        </select>

        <select
          aria-label={t("Servis növü")}
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
        >
          <option value="all">
            {t("Bütün servis növləri")}
          </option>

          {Object.entries(SERVICE_TYPES).map(
            ([key, label]) => (
              <option key={key} value={key}>
                {t(label)}
              </option>
            )
          )}
        </select>

        {activeTab === "history" && (
          <input
            className="cp-service-month"
            type="month"
            aria-label={t("Ay filtri")}
            value={monthFilter}
            onChange={e =>
              setMonthFilter(e.target.value)
            }
          />
        )}

        <button
          className="cp-expense-reset"
          title={t("Filtrləri sıfırla")}
          aria-label={t("Filtrləri sıfırla")}
          onClick={resetFilters}
        >
          <RotateCcw size={18} />
        </button>

      </div>

      {/* LOADING AND ERROR */}

      {loading && (
        <div className="cray-loading">
          {t("Servis məlumatları yüklənir...")}
        </div>
      )}

      {error && (
        <div className="cray-error" role="alert">
          <span>{t(error)}</span>

          <button onClick={() => setReload(n => n + 1)}>
            {t("Yenidən yoxla")}
          </button>
        </div>
      )}

      {/* SERVICE HISTORY */}

      {!loading &&
        !error &&
        activeTab === "history" &&
        filteredRecords.length > 0 && (

          <>

            <div className="cp-expense-summary">

              <span>
                {countLabel("servis qeydi", filteredRecords.length)}
              </span>

              <div>
                {t("Seçilmiş servis xərcləri:")}
                <strong>{money(filteredTotal)}</strong>
              </div>

            </div>

            <div className="cray-content-panel">

              <div className="cray-table-wrapper">

                <table className="cray-table cp-service-table">

                  <thead>
                    <tr>
                      <th>№</th>
                      <th>{t("Avtomobil")}</th>
                      <th>{t("Servis")}</th>
                      <th>{t("Tarix")}</th>
                      <th>{t("Yürüş")}</th>
                      <th>{t("Xərc")}</th>
                      <th>{t("Əməliyyatlar")}</th>
                    </tr>
                  </thead>

                  <tbody>

                    {filteredRecords.map((record, index) => (

                      <tr key={record.id}>

                        <td>{index + 1}</td>

                        <td>
                          <div className="cp-service-car">

                            <div className="cp-service-car-icon">
                              <CarFront size={19} />
                            </div>

                            <strong>{record.carName}</strong>

                          </div>
                        </td>

                        <td>

                          <div className="cp-service-name">
                            <strong>{record.title}</strong>

                            <small>
                              {t(SERVICE_TYPES[record.type]) ||
                                t("Digər xidmətlər")}
                            </small>
                          </div>

                        </td>

                        <td>{formatDate(record.date)}</td>

                        <td>{kilometers(record.mileage)}</td>

                        <td className="cray-money">
                          {money(record.cost)}
                        </td>

                        <td>

                          <div className="cp-driver-actions">

                            <button
                              title={t("Ətraflı bax")}
                              aria-label={t("Ətraflı bax")}
                              onClick={() =>
                                setModal({
                                  mode: "view",
                                  record,
                                })
                              }
                            >
                              <Eye size={17} />
                            </button>

                            <button
                              className="edit"
                              title={t("Redaktə et")}
                              aria-label={t("Redaktə et")}
                              onClick={() =>
                                setModal({
                                  mode: "edit",
                                  record,
                                })
                              }
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              className="delete"
                              title={t("Sil")}
                              aria-label={t("Sil")}
                              onClick={() =>
                                handleDelete(record)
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

      {/* SERVICE REMINDERS */}

      {!loading &&
        !error &&
        activeTab === "reminders" && (

          <div className="cp-service-reminders">

            {filteredReminders.map(record => (

              <div
                key={record.id}
                className={
                  `cp-service-reminder-card ${record.reminderStatus}`
                }
              >

                <div className="cp-service-reminder-header">

                  <div className="cp-service-car-icon">
                    <Wrench size={22} />
                  </div>

                  <div className="cp-service-name">
                    <strong>{record.carName}</strong>
                    <small>{record.title}</small>
                  </div>

                  <span className={
                    `cp-service-status ${record.reminderStatus}`
                  }>
                    {t(reminderLabels[record.reminderStatus])}
                  </span>

                </div>

                <div className="cp-service-reminder-details">

                  <div>
                    <CalendarDays size={17} />

                    <span>{t("Növbəti servis tarixi")}</span>

                    <strong>
                      {formatDate(record.nextDate)}
                    </strong>
                  </div>

                  <div>
                    <Gauge size={17} />

                    <span>{t("Növbəti servis kilometri")}</span>

                    <strong>
                      {kilometers(record.nextMileage)}
                    </strong>
                  </div>

                  <div>
                    <CarFront size={17} />

                    <span>{t("Son məlum yürüş")}</span>

                    <strong>
                      {kilometers(record.currentMileage)}
                    </strong>
                  </div>

                </div>

                <div className="cp-service-reminder-footer">

                  <div>

                    {record.daysLeft !== null && (
                      <span>
                        {record.daysLeft < 0
                          ? t("{count} gün gecikib", { count: Math.abs(record.daysLeft) })
                          : record.daysLeft === 0
                            ? t("Servis bu gündür")
                            : t("{count} gün qalıb", { count: record.daysLeft })}
                      </span>
                    )}

                    {record.kmLeft !== null && (
                      <span>
                        {record.kmLeft < 0
                          ? t("{count} km keçib", { count: Math.abs(record.kmLeft) })
                          : record.kmLeft === 0
                            ? t("Servis kilometri çatıb")
                            : t("{count} km qalıb", { count: record.kmLeft })}
                      </span>
                    )}

                    {record.nextMileage !== null &&
                      record.nextMileage !== undefined &&
                      record.kmLeft === null && (
                        <span>
                          {t("Cari yürüş barədə məlumat yoxdur")}
                        </span>
                    )}

                  </div>

                  <button
                    className="cray-secondary-button"
                    onClick={() =>
                      setModal({
                        mode: "view",
                        record,
                      })
                    }
                  >
                    {t("Ətraflı bax")}
                  </button>

                </div>

              </div>

            ))}

          </div>

      )}

      {/* EMPTY STATE */}

      {!loading &&
        !error &&
        (
          activeTab === "history"
            ? filteredRecords.length === 0
            : filteredReminders.length === 0
        ) && (

          <div className="cray-empty">

            <Wrench size={45} />

            <h3>
              {activeTab === "history"
                ? t("Servis qeydi tapılmadı")
                : t("Növbəti servis tapılmadı")}
            </h3>

            <p>
              {activeTab === "history"
                ? t("Yeni servis əlavə edin və ya filtrləri dəyişin.")
                : t("Növbəti servis tarixini və kilometrini qeyd edin.")}
            </p>

            {ownedCars.length > 0 && (
              <button
                className="cray-primary-button"
                onClick={() =>
                  setModal({
                    mode: "add",
                    record: null,
                  })
                }
              >
                <Plus size={18} />
                {t("Servis əlavə et")}
              </button>
            )}

          </div>

      )}

      {/* MODAL */}

      {modal && (
        <AddServiceModal
          key={`${modal.mode}-${modal.record?.id || "new"}`}
          initial={modal.record}
          cars={ownedCars}
          readOnly={modal.mode === "view"}
          onClose={() => setModal(null)}
          onSave={handleSave}
        />
      )}

    </div>
  );
}
