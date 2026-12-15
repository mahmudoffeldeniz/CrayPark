import { t } from "../i18n";

import React from "react";

import {
  CarFront,
  Wallet,
  CalendarDays,
  Receipt,
  Plus,
  ArrowRight,
  BarChart3,
} from "lucide-react";

import {
  parseExpenses,
  formatMoney,
  formatDate,
} from "../components/CarDetails";

import "./Dashboard.css";

const monthLabels = [
  "Yan", "Fev", "Mar", "Apr", "May", "İyn",
  "İyl", "Avq", "Sen", "Okt", "Noy", "Dek",
];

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

export default function Dashboard({
  cars = [],
  user,
  loading,
  fetchError,
  onAdd,
  onNavigate,
}) {
  // ALL EXPENSES

  const expenses = cars.flatMap(car =>
    parseExpenses(car.expenses).map(expense => ({
      ...expense,
      carId: car.id,
      carName: car.title,
      amount: Number.isFinite(Number(expense.amount))
        ? Number(expense.amount)
        : 0,
    }))
  );

  // CURRENT MONTH

  const currentMonth = getMonthKey(new Date());

  const monthlyExpenses = expenses.filter(
    expense =>
      getMonthKey(expense.createdAt) === currentMonth
  );

  // TOTAL EXPENSES

  const totalExpenses = expenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  );

  const monthTotal = monthlyExpenses.reduce(
    (sum, expense) => sum + expense.amount,
    0
  );

  // LAST 6 MONTHS

  const [year, month] = currentMonth.split("-").map(Number);

  const chartData = Array.from(
    { length: 6 },
    (_, index) => {
      const date = new Date(
        Date.UTC(year, month - 1 - (5 - index), 1)
      );

      const key = date.toISOString().slice(0, 7);

      const label = monthLabels[date.getUTCMonth()];

      const amount = expenses
        .filter(
          expense =>
            getMonthKey(expense.createdAt) === key
        )
        .reduce(
          (sum, expense) => sum + expense.amount,
          0
        );

      return {
        key,
        label,
        amount,
      };
    }
  );

  const maxAmount = Math.max(
    ...chartData.map(item => Math.abs(item.amount)),
    1
  );

  // RECENT EXPENSES

  const recentExpenses = expenses
    .filter(expense => getMonthKey(expense.createdAt))
    .sort(
      (a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt)
    )
    .slice(0, 7);

  // STATISTICS

  const stats = [
    {
      title: t("Ümumi avtomobillər"),
      value: cars.length,
      description: t("Avtomobil parkı"),
      icon: CarFront,
      color: "gold",
    },
    {
      title: t("Ümumi xərclər"),
      value: formatMoney(totalExpenses),
      description: t("Bütün dövrlər üzrə"),
      icon: Wallet,
      color: "green",
    },
    {
      title: t("Bu ayın xərcləri"),
      value: formatMoney(monthTotal),
      description: t("Cari ay üzrə"),
      icon: CalendarDays,
      color: "blue",
    },
    {
      title: t("Xərc qeydləri"),
      value: expenses.length,
      description: t("Bütün əməliyyatlar"),
      icon: Receipt,
      color: "purple",
    },
  ];

  return (
    <div className="cray-page cp-dashboard">

      {/* PAGE HEADER */}

      <div className="cray-page-heading">

        <div>
          <span className="cray-eyebrow">
            {t("CRAY PARK MANAGEMENT")}
          </span>

          <h1>{t("Dashboard")}</h1>

          <p>
            {t("Avtomobil parkının maliyyə və idarəetmə göstəriciləri.")}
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

      <div className="cray-stats-grid">

        {stats.map(stat => {
          const Icon = stat.icon;

          return (
            <div
              className="cray-stat-card cp-dashboard-stat"
              key={stat.title}
            >

              <div className="cray-stat-top">

                <span>{stat.title}</span>

                <div
                  className={`cp-stat-icon ${stat.color}`}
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

      {!loading && !fetchError && (

        <>

          {/* MONTHLY CHART */}

          <div className="cp-dashboard-panel">

            <div className="cp-dashboard-panel-header">

              <div>
                <h2>{t("Aylıq xərc statistikası")}</h2>
                <p>{t("Son 6 ay üzrə xərclər")}</p>
              </div>

              <div className="cp-dashboard-panel-icon">
                <BarChart3 size={22} />
              </div>

            </div>

            <div className="cp-chart">

              {chartData.map(item => (

                <div
                  className="cp-chart-column"
                  key={item.key}
                >

                  <div className="cp-chart-value">
                    {formatMoney(item.amount)}
                  </div>

                  <div className="cp-chart-track">

                    <div
                      className="cp-chart-bar"
                      style={{
                        height: `${
                          (Math.abs(item.amount) /
                            maxAmount) * 100
                        }%`,
                        background:
                          item.amount < 0
                            ? "#e08080"
                            : undefined,
                      }}
                      title={formatMoney(item.amount)}
                    />

                  </div>

                  <div className="cp-chart-label">
                    {t(item.label)}
                  </div>

                </div>

              ))}

            </div>

          </div>

          {/* RECENT EXPENSES */}

          <div className="cray-content-panel cp-recent-panel">

            <div className="cray-panel-heading">

              <div>
                <h2>{t("Son xərc əməliyyatları")}</h2>

                <p>
                  {t("Avtomobillər üzrə son qeydə alınmış xərclər")}
                </p>
              </div>

              <button
                type="button"
                className="cray-secondary-button cp-view-all"
                onClick={() => onNavigate("cars")}
              >
                {t("Avtomobillər")}
                <ArrowRight size={16} />
              </button>

            </div>

            <div className="cray-table-wrapper">

              <table className="cray-table">

                <thead>
                  <tr>
                    <th>{t("Avtomobil")}</th>
                    <th>{t("Xərc növü")}</th>
                    <th>{t("Tarix")}</th>
                    <th>{t("Məbləğ")}</th>
                  </tr>
                </thead>

                <tbody>

                  {recentExpenses.map((expense, index) => (

                    <tr
                      key={`${expense.carId}-${expense.id}-${index}`}
                    >

                      <td>{expense.carName}</td>

                      <td>
                        {expense.title || t("Digər xərc")}
                      </td>

                      <td>
                        {formatDate(expense.createdAt)}
                      </td>

                      <td className="cray-money">
                        {formatMoney(expense.amount)}
                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

              {recentExpenses.length === 0 && (
                <div className="cp-dashboard-empty">
                  {t("Tarixi qeyd edilmiş xərc mövcud deyil.")}
                </div>
              )}

            </div>

          </div>

        </>

      )}

    </div>
  );
}
