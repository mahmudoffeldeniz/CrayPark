import { t, countLabel, locale } from "../i18n";

import React, { useState } from "react";

import {
  Wallet,
  CalendarDays,
  Calendar,
  Receipt,
  Search,
  Plus,
  Pencil,
  CarFront,
  RotateCcw,
} from "lucide-react";

import {
  parseExpenses,
  formatMoney,
  formatDate,
} from "../components/CarDetails";

import "./Expenses.css";

// MONTH KEY

function getMonthKey(value) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Baku",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);

  const year = parts.find(p => p.type === "year").value;
  const month = parts.find(p => p.type === "month").value;

  return `${year}-${month}`;
}

// MONTH LABEL

function getMonthLabel(key) {
  const [year, month] = key.split("-").map(Number);

  return new Intl.DateTimeFormat(locale(), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

// TOTAL

function getTotal(items) {
  return items.reduce(
    (sum, item) => sum + item.amount,
    0
  );
}

export default function Expenses({
  cars = [],
  user,
  token,
  loading,
  fetchError,
  onEdit,
}) {
  const [query, setQuery] = useState("");
  const [carFilter, setCarFilter] = useState("all");
  const [monthFilter, setMonthFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [addCarId, setAddCarId] = useState("");

  // ALL EXPENSES

  const expenses = cars.flatMap(car =>
    parseExpenses(car.expenses).map((expense, index) => ({
      ...expense,
      rowKey: `${car.id}-${expense.id || index}-${index}`,
      carId: car.id,
      carName: car.title,
      ownerId: car.ownerId,
      amount: Number.isFinite(Number(expense.amount))
        ? Number(expense.amount)
        : 0,
      monthKey: getMonthKey(expense.createdAt),
    }))
  );

  // CURRENT AND PREVIOUS MONTH

  const currentMonth = getMonthKey(new Date());

  const [year, month] = currentMonth
    .split("-")
    .map(Number);

  const previousMonth = new Date(
    Date.UTC(year, month - 2, 1)
  ).toISOString().slice(0, 7);

  const availableMonths = [
    ...new Set([
      currentMonth,
      previousMonth,
      ...expenses.map(item => item.monthKey),
    ].filter(Boolean)),
  ].sort().reverse();

  // STATISTICS

  const totalExpenses = getTotal(expenses);

  const currentTotal = getTotal(
    expenses.filter(
      item => item.monthKey === currentMonth
    )
  );

  const previousTotal = getTotal(
    expenses.filter(
      item => item.monthKey === previousMonth
    )
  );

  const stats = [
    {
      title: t("Ümumi xərclər"),
      value: formatMoney(totalExpenses),
      description: t("Bütün dövrlər üzrə"),
      icon: Wallet,
      color: "gold",
    },
    {
      title: t("Bu ayın xərcləri"),
      value: formatMoney(currentTotal),
      description: getMonthLabel(currentMonth),
      icon: CalendarDays,
      color: "blue",
    },
    {
      title: t("Keçən ayın xərcləri"),
      value: formatMoney(previousTotal),
      description: getMonthLabel(previousMonth),
      icon: Calendar,
      color: "purple",
    },
    {
      title: t("Xərc qeydləri"),
      value: expenses.length,
      description: t("Ümumi əməliyyatlar"),
      icon: Receipt,
      color: "green",
    },
  ];

  // FILTER AND SORT

  const filteredExpenses = expenses
    .filter(item => {
      const searchText = [
        item.title || t("Digər xərc"),
        item.carName,
      ]
        .join(" ")
        .toLocaleLowerCase(locale());

      const matchesSearch = searchText.includes(
        query.trim().toLocaleLowerCase(locale())
      );

      const matchesCar =
        carFilter === "all" ||
        item.carId === carFilter;

      const matchesMonth =
        monthFilter === "all" ||
        item.monthKey === monthFilter;

      return (
        matchesSearch &&
        matchesCar &&
        matchesMonth
      );
    })
    .sort((a, b) => {
      if (sortOrder === "highest") {
        return b.amount - a.amount;
      }

      if (sortOrder === "lowest") {
        return a.amount - b.amount;
      }

      const dateA = Date.parse(a.createdAt);
      const dateB = Date.parse(b.createdAt);

      if (!Number.isFinite(dateA)) {
        return Number.isFinite(dateB) ? 1 : 0;
      }

      if (!Number.isFinite(dateB)) {
        return -1;
      }

      return sortOrder === "oldest"
        ? dateA - dateB
        : dateB - dateA;
    });

  const filteredTotal = getTotal(filteredExpenses);

  // MANAGE EXPENSES

  const ownedCars = user?.id && token
    ? cars.filter(car => car.ownerId === user.id)
    : [];

  const selectedCar =
    ownedCars.find(car => car.id === addCarId) ||
    ownedCars[0];

  const handleAddExpense = () => {
    if (selectedCar) {
      onEdit(selectedCar);
    }
  };

  const handleEditExpense = carId => {
    const car = ownedCars.find(
      item => item.id === carId
    );

    if (car) {
      onEdit(car);
    }
  };

  // RESET FILTERS

  const resetFilters = () => {
    setQuery("");
    setCarFilter("all");
    setMonthFilter("all");
    setSortOrder("newest");
  };

  return (
    <div className="cray-page cp-expenses-page">

      {/* PAGE HEADER */}

      <div className="cray-page-heading">
        <div>
          <span className="cray-eyebrow">
            {t("EXPENSE MANAGEMENT")}
          </span>

          <h1>{t("Xərclər")}</h1>

          <p>
            {t("Avtomobil parkının bütün maliyyə xərclərini idarə edin.")}
          </p>
        </div>
      </div>

      {/* STATISTICS */}

      <div className="cray-stats-grid">

        {stats.map(stat => {
          const Icon = stat.icon;

          return (
            <div
              className="cray-stat-card"
              key={stat.title}
            >
              <div className="cray-stat-top">

                <span>{stat.title}</span>

                <div
                  className={`cp-expense-stat-icon ${stat.color}`}
                >
                  <Icon size={23} strokeWidth={1.7} />
                </div>

              </div>

              <h2>
                {loading || fetchError
                  ? "—"
                  : stat.value}
              </h2>

              <p>{stat.description}</p>

            </div>
          );
        })}

      </div>

      {/* ADD EXPENSE */}

      {!loading &&
        !fetchError &&
        ownedCars.length > 0 && (

          <div className="cp-expense-add-panel">

            <div className="cp-expense-add-info">

              <div className="cp-expense-add-icon">
                <Plus size={24} />
              </div>

              <div>
                <h3>{t("Yeni xərc əlavə et")}</h3>

                <p>
                  {t("Xərc əlavə etmək üçün avtomobil seçin.")}
                </p>
              </div>

            </div>

            <div className="cp-expense-add-actions">

              <select
                aria-label={t("Xərc üçün avtomobil seç")}
                value={selectedCar?.id || ""}
                onChange={e => setAddCarId(e.target.value)}
              >
                {ownedCars.map(car => (
                  <option
                    key={car.id}
                    value={car.id}
                  >
                    {car.title} ({String(car.id).slice(0, 8)})
                  </option>
                ))}
              </select>

              <button
                type="button"
                className="cray-primary-button"
                onClick={handleAddExpense}
              >
                <Plus size={19} />
                {t("Xərc əlavə et")}
              </button>

            </div>

          </div>

      )}

      {/* FILTERS */}

      <div className="cp-expense-toolbar">

        <label className="cp-expense-search">

          <Search size={19} />

          <input
            type="search"
            placeholder={t("Xərc və ya avtomobil axtar...")}
            aria-label={t("Xərc axtar")}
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

          {cars.map(car => (
            <option
              key={car.id}
              value={car.id}
            >
              {car.title} ({String(car.id).slice(0, 8)})
            </option>
          ))}

        </select>

        <select
          aria-label={t("Ay filtri")}
          value={monthFilter}
          onChange={e => setMonthFilter(e.target.value)}
        >

          <option value="all">
            {t("Bütün tarixlər")}
          </option>

          {availableMonths.map(key => (
            <option key={key} value={key}>
              {getMonthLabel(key)}
            </option>
          ))}

        </select>

        <select
          aria-label={t("Sıralama")}
          value={sortOrder}
          onChange={e => setSortOrder(e.target.value)}
        >
          <option value="newest">
            {t("Ən yeni")}
          </option>

          <option value="oldest">
            {t("Ən köhnə")}
          </option>

          <option value="highest">
            {t("Ən yüksək məbləğ")}
          </option>

          <option value="lowest">
            {t("Ən aşağı məbləğ")}
          </option>
        </select>

        <button
          type="button"
          className="cp-expense-reset"
          title={t("Filtrləri sıfırla")}
          aria-label={t("Filtrləri sıfırla")}
          onClick={resetFilters}
        >
          <RotateCcw size={18} />
        </button>

      </div>

      {/* FILTERED SUMMARY */}

      {!loading && !fetchError && (

        <div className="cp-expense-summary">

          <span>
            {countLabel("xərc qeydi", filteredExpenses.length)}
          </span>

          <div>
            {t("Seçilmiş xərclər:")}

            <strong>
              {formatMoney(filteredTotal)}
            </strong>
          </div>

        </div>

      )}

      {/* EXPENSE TABLE */}

      {!loading &&
        !fetchError &&
        filteredExpenses.length > 0 && (

          <div className="cray-content-panel">

            <div className="cray-table-wrapper">

              <table className="cray-table cp-expense-table">

                <thead>
                  <tr>
                    <th>№</th>
                    <th>{t("Avtomobil")}</th>
                    <th>{t("Xərc növü")}</th>
                    <th>{t("Tarix")}</th>
                    <th>{t("Məbləğ")}</th>
                    {ownedCars.length > 0 && (
                      <th>{t("Əməliyyatlar")}</th>
                    )}
                  </tr>
                </thead>

                <tbody>

                  {filteredExpenses.map((item, index) => (

                    <tr key={item.rowKey}>

                      <td>{index + 1}</td>

                      <td>
                        <div className="cp-expense-car">

                          <div className="cp-expense-car-icon">
                            <CarFront size={19} />
                          </div>

                          <strong>
                            {item.carName}
                          </strong>

                        </div>
                      </td>

                      <td>
                        <div className="cp-expense-name">

                          <Receipt size={16} />

                          {item.title || t("Digər xərc")}

                        </div>
                      </td>

                      <td>
                        {formatDate(item.createdAt)}
                      </td>

                      <td className="cray-money">
                        {formatMoney(item.amount)}
                      </td>

                      {ownedCars.length > 0 && (
                        <td>

                          {ownedCars.some(
                            car => car.id === item.carId
                          ) ? (

                            <button
                              type="button"
                              className="cp-expense-edit"
                              title={t("Avtomobilin xərclərini redaktə et")}
                              aria-label={t("Avtomobilin xərclərini redaktə et")}
                              onClick={() =>
                                handleEditExpense(item.carId)
                              }
                            >
                              <Pencil size={17} />
                            </button>

                          ) : "—"}

                        </td>
                      )}

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          </div>

      )}

      {/* EMPTY STATE */}

      {!loading &&
        !fetchError &&
        filteredExpenses.length === 0 && (

          <div className="cray-empty">

            <Receipt size={45} />

            <h3>{t("Xərc tapılmadı")}</h3>

            <p>
              {t("Seçilmiş filtrlərə uyğun xərc mövcud deyil.")}
            </p>

            <button
              type="button"
              className="cray-secondary-button"
              onClick={resetFilters}
            >
              {t("Filtrləri sıfırla")}
            </button>

          </div>

      )}

    </div>
  );
}
