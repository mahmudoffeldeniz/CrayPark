import { Notice, useFeedback } from "./Feedback";
import { t, amount } from "../i18n";
import { BACKEND_ORIGIN } from "../services/apiOrigin";

import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  TrendingUp,
  Wallet,
  ChartNoAxesColumn,
  Receipt,
} from "lucide-react";

import { parseExpenses } from "./CarDetails";

function monthKey(value) {
  const date = new Date(value);

  if (!value || Number.isNaN(date.getTime())) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Baku",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);

  return (
    parts.find(p => p.type === "year").value +
    "-" +
    parts.find(p => p.type === "month").value
  );
}

function money(value) {
  return amount(value) + " AZN";
}

function cents(value) {
  const amount = Number(value);

  return Number.isFinite(amount)
    ? Math.round(amount * 100)
    : 0;
}

export default function DashboardFinance({
  cars = [],
  user,
  token,
  loading: carsLoading,
  fetchError,
}) {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const userId = user?.id;
  const { revision } = useFeedback();

  useEffect(() => {
    if (!userId || !token) {
      setPayments([]);
      return;
    }

    const controller = new AbortController();

    setLoading(true);
    setError("");

    axios.get(`${BACKEND_ORIGIN}/api/income`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
      signal: controller.signal,
    })
      .then(res => {
        if (!controller.signal.aborted) {
          setPayments(res.data);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError("Gəlirlər yüklənmədi.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();

  }, [userId, token, revision]);

  if (!userId || !token) return null;

  const currentMonth = monthKey(new Date());

  const income = payments
    .filter(item =>
      item.date.startsWith(currentMonth)
    )
    .reduce(
      (sum, item) => sum + cents(item.paidAmount),
      0
    ) / 100;

  const debt = payments.reduce(
    (sum, item) => sum + cents(item.debt),
    0
  ) / 100;

  const expenses = cars
    .filter(car => car.ownerId === userId)
    .flatMap(car => parseExpenses(car.expenses))
    .filter(item =>
      monthKey(item.createdAt) === currentMonth
    )
    .reduce(
      (sum, item) => sum + cents(item.amount),
      0
    ) / 100;

  const difference = income - expenses;

  const stats = [
    {
      title: t("Bu ayın gəliri"),
      value: income,
      icon: TrendingUp,
      color: "var(--cray-success)",
    },
    {
      title: t("Bu ayın xərcləri"),
      value: expenses,
      icon: Wallet,
      color: "var(--cray-danger)",
    },
    {
      title: t("Gəlir − xərc"),
      value: difference,
      icon: ChartNoAxesColumn,
      color: difference >= 0 ? "var(--cray-accent-text)" : "var(--cray-danger)",
    },
    {
      title: t("Ümumi sürücü borcu"),
      value: debt,
      icon: Receipt,
      color: "var(--cray-danger)",
    },
  ];

  return (
    <section style={{ margin: "24px 0" }}>

      <h2 style={{
        color: "var(--cray-accent-text)",
        fontSize: "19px",
        marginBottom: "18px",
      }}>
        {t("Aylıq maliyyə vəziyyəti")}
      </h2>

      {(error || fetchError) && (
        <Notice>
          {t("Maliyyə məlumatları tam yüklənmədi.")}
        </Notice>
      )}

      <div className="cray-stats-grid">

        {stats.map(({ title, value, icon: Icon, color }) => (
          <div className="cray-stat-card" key={title}>

            <div className="cray-stat-top">
              <span>{title}</span>
              <Icon size={24} color={color} />
            </div>

            <h2 style={{ color }}>
              {loading || carsLoading || error || fetchError
                ? "—"
                : money(value)}
            </h2>

          </div>
        ))}

      </div>

      <p style={{
        color: "var(--cray-muted)",
        fontSize: "12px",
        marginTop: "12px",
      }}>
        {t("Hesablamalar sistemə daxil edilmiş ödənişlər və avtomobil xərcləri üzrə aparılır.")}
      </p>

    </section>
  );
}
