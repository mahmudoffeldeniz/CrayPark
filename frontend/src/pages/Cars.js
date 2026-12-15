import { t, countLabel, locale } from "../i18n";
import { BACKEND_ORIGIN } from "../services/apiOrigin";

import React, { useState } from "react";

import {
  CarFront,
  Plus,
  Search,
  LayoutGrid,
  List,
  Eye,
  Pencil,
  Trash2,
  Wallet,
} from "lucide-react";

import CarCard from "../components/CarCard";

import CarDetails, {
  parseExpenses,
  formatMoney,
  formatDate,
} from "../components/CarDetails";

import "./Cars.css";

const API_ORIGIN = BACKEND_ORIGIN;

function getTotal(car) {
  return parseExpenses(car.expenses).reduce(
    (sum, item) => {
      const amount = Number(item.amount);

      return sum + (
        Number.isFinite(amount) ? amount : 0
      );
    },
    0
  );
}

function getImageUrl(url) {
  if (!url) return "";

  if (/^https?:\/\//i.test(url)) return url;

  return `${API_ORIGIN}/${url.replace(/^\/+/, "")}`;
}

export default function Cars({
  cars = [],
  user,
  loading,
  fetchError,
  onAdd,
  onEdit,
  onDelete,
}) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("list");
  const [selectedId, setSelectedId] = useState(null);

  const selectedCar = cars.find(
    car => car.id === selectedId
  );

  // SEARCH

  const filteredCars = cars.filter(car =>
    String(car.title || "")
      .toLocaleLowerCase(locale())
      .includes(
        query.trim().toLocaleLowerCase(locale())
      )
  );

  // STATISTICS

  const totalExpenses = cars.reduce(
    (sum, car) => sum + getTotal(car),
    0
  );

  const expenseCount = cars.reduce(
    (sum, car) =>
      sum + parseExpenses(car.expenses).length,
    0
  );

  const stats = [
    {
      label: t("Ümumi avtomobillər"),
      value: cars.length,
      icon: CarFront,
    },
    {
      label: t("Ümumi xərclər"),
      value: formatMoney(totalExpenses),
      icon: Wallet,
    },
    {
      label: t("Xərc qeydləri"),
      value: expenseCount,
      icon: List,
    },
  ];

  return (
    <section className="cray-page cray-cars-page">

      {/* PAGE HEADER */}

      <div className="cray-page-heading">
        <div>
          <span className="cray-eyebrow">
            {t("FLEET MANAGEMENT")}
          </span>

          <h1>{t("Avtomobillər")}</h1>

          <p>
            {t("Avtomobil parkının idarə edilməsi")}
          </p>
        </div>

        {user && (
          <button
            type="button"
            className="cray-primary-button"
            onClick={onAdd}
          >
            <Plus size={20} />
            {t("Avtomobil əlavə et")}
          </button>
        )}
      </div>

      {/* STATISTICS */}

      <div className="cp-cars-stats">

        {stats.map(({ label, value, icon: Icon }) => (
          <div
            className="cray-stat-card"
            key={label}
          >
            <div className="cray-stat-top">

              <span>{label}</span>

              <div className="cray-stat-icon">
                <Icon size={22} />
              </div>

            </div>

            <h2>
              {loading || fetchError ? "—" : value}
            </h2>

          </div>
        ))}

      </div>

      {/* SEARCH AND VIEW SWITCH */}

      <div className="cp-cars-toolbar">

        <label className="cp-cars-search">

          <Search size={19} />

          <input
            type="search"
            aria-label={t("Avtomobil axtar")}
            placeholder={t("Avtomobil axtar...")}
            value={query}
            onChange={e => setQuery(e.target.value)}
          />

        </label>

        <span className="cp-cars-count">
          {loading || fetchError
            ? "—"
            : countLabel("avtomobil", filteredCars.length)}
        </span>

        <div
          className="cp-view-switch"
          role="group"
          aria-label={t("Görünüş seçimi")}
        >

          <button
            type="button"
            title={t("Cədvəl görünüşü")}
            aria-label={t("Cədvəl görünüşü")}
            aria-pressed={view === "list"}
            className={
              view === "list" ? "active" : ""
            }
            onClick={() => setView("list")}
          >
            <List size={20} />
          </button>

          <button
            type="button"
            title={t("Kart görünüşü")}
            aria-label={t("Kart görünüşü")}
            aria-pressed={view === "grid"}
            className={
              view === "grid" ? "active" : ""
            }
            onClick={() => setView("grid")}
          >
            <LayoutGrid size={20} />
          </button>

        </div>

      </div>

      {/* EMPTY STATE */}

      {!loading &&
        !fetchError &&
        filteredCars.length === 0 && (

          <div className="cray-empty">

            <CarFront size={40} />

            <h3>
              {query.trim()
                ? t("Nəticə tapılmadı")
                : t("Avtomobil mövcud deyil")}
            </h3>

            <p>
              {query.trim()
                ? t("Başqa ad ilə axtarın.")
                : t("Avtomobil siyahısı hazırda boşdur.")}
            </p>

          </div>
      )}

      {/* CAR GRID */}

      {!loading &&
        !fetchError &&
        filteredCars.length > 0 &&
        view === "grid" && (

          <div className="car-grid cray-car-grid">

            {filteredCars.map(car => (

              <CarCard
                key={car.id}
                car={car}
                meId={user?.id}
                onEdit={onEdit}
                onDelete={onDelete}
              />

            ))}

          </div>

      )}

      {/* CAR TABLE */}

      {!loading &&
        !fetchError &&
        filteredCars.length > 0 &&
        view === "list" && (

          <div className="cray-content-panel">

            <div className="cray-table-wrapper">

              <table className="cray-table cp-cars-table">

                <thead>

                  <tr>
                    <th>№</th>
                    <th>{t("Avtomobil")}</th>
                    <th>{t("Əlavə edilmə tarixi")}</th>
                    <th>{t("Xərc sayı")}</th>
                    <th>{t("Ümumi xərc")}</th>
                    <th>{t("Əməliyyatlar")}</th>
                  </tr>

                </thead>

                <tbody>

                  {filteredCars.map((car, index) => {

                    const canManage = Boolean(
                      user?.id &&
                      user.id === car.ownerId
                    );

                    return (

                      <tr key={car.id}>

                        <td>{index + 1}</td>

                        <td>

                          <button
                            type="button"
                            className="cp-car-name"
                            onClick={() =>
                              setSelectedId(car.id)
                            }
                          >

                            <span className="cp-car-thumb">

                              <CarFront size={23} />

                              {car.imageUrl && (

                                <img
                                  src={getImageUrl(car.imageUrl)}
                                  alt={car.title}
                                  loading="lazy"
                                  onError={e => {
                                    e.currentTarget.hidden = true;
                                  }}
                                />

                              )}

                            </span>

                            <strong>
                              {car.title}
                            </strong>

                          </button>

                        </td>

                        <td>
                          {formatDate(car.createdAt)}
                        </td>

                        <td>
                          {parseExpenses(car.expenses).length}
                        </td>

                        <td className="cray-money">
                          {formatMoney(getTotal(car))}
                        </td>

                        <td>

                          <div className="cp-car-actions">

                            <button
                              type="button"
                              title={t("Ətraflı bax")}
                              aria-label={t("Ətraflı bax")}
                              onClick={() =>
                                setSelectedId(car.id)
                              }
                            >
                              <Eye size={17} />
                            </button>

                            {canManage && (

                              <>

                                <button
                                  type="button"
                                  className="cp-edit"
                                  title={t("Redaktə et")}
                                  aria-label={t("Redaktə et")}
                                  onClick={() => onEdit(car)}
                                >
                                  <Pencil size={17} />
                                </button>

                                <button
                                  type="button"
                                  className="cp-delete"
                                  title={t("Sil")}
                                  aria-label={t("Sil")}
                                  onClick={() =>
                                    onDelete(car.id)
                                  }
                                >
                                  <Trash2 size={17} />
                                </button>

                              </>

                            )}

                          </div>

                        </td>

                      </tr>

                    );

                  })}

                </tbody>

              </table>

            </div>

          </div>

      )}

      {/* CAR DETAILS MODAL */}

      {selectedCar && (

        <CarDetails
          key={selectedCar.id}
          car={selectedCar}
          onClose={() => setSelectedId(null)}
        />

      )}

    </section>
  );
}
