import { t } from "../i18n";

import React from "react";

import {
  LayoutDashboard,
  CarFront,
  Users,
  Wallet,
  TrendingUp,
  Wrench,
  ChartNoAxesColumn,
  Settings,
  LogOut,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";

import "./Sidebar.css";

const menuItems = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
  },
  {
    id: "cars",
    label: "Avtomobillər",
    icon: CarFront,
  },
  {
    id: "drivers",
    label: "Sürücülər",
    icon: Users,
  },
  {
    id: "expenses",
    label: "Xərclər",
    icon: Wallet,
  },
  {
    id: "income",
    label: "Gəlirlər",
    icon: TrendingUp,
  },
  {
    id: "service",
    label: "Servis və təmir",
    icon: Wrench,
  },
 
  {
    id: "settings",
    label: "Tənzimləmələr",
    icon: Settings,
  },
];

export default function Sidebar({
  activePage = "dashboard",
  onNavigate,
  user,
  onLogout,
}) {
  return (
    <aside className="cray-sidebar">

      {/* Logo */}

      <div className="cray-sidebar-brand">
        <div className="cray-brand-logo">
          CP
        </div>

        <div className="cray-brand-text">
          <h2>CRAY PARK</h2>
          <span>{t("FLEET MANAGEMENT")}</span>
        </div>
      </div>

      {/* Navigation */}

      <nav className="cray-sidebar-menu">

        <div className="cray-menu-heading">
          {t("İDARƏETMƏ")}
        </div>

        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;

          return (
            <button
              key={item.id}
              type="button"
              className={`cray-sidebar-link ${
                isActive ? "active" : ""
              }`}
              onClick={() => onNavigate?.(item.id)}
              aria-current={isActive ? "page" : undefined}
            >
              <Icon size={20} strokeWidth={1.7} />

              <span className="cray-link-label">
                {t(item.label)}
              </span>

              {isActive && (
                <ChevronRight
                  size={15}
                  className="cray-link-arrow"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* User profile */}

      <div className="cray-sidebar-bottom">

        <div className="cray-profile">

          <div className="cray-profile-avatar">
            <ShieldCheck size={23} />
          </div>

          <div className="cray-profile-info">
            <strong>
              {user?.name || (user ? t("İstifadəçi") : t("Qonaq"))}
            </strong>

            <span>
              {user ? t("İstifadəçi hesabı") : t("İzləyici hesabı")}
            </span>
          </div>

        </div>

        {user && (
          <button
            type="button"
            className="cray-logout-button"
            onClick={onLogout}
          >
            <LogOut size={18} />

            <span>{t("Çıxış et")}</span>
          </button>
        )}

        <div className="cray-sidebar-footer">

          <div className="cray-system-status">
            <span className="cray-status-dot" />
            {t("İdarəetmə sistemi")}
          </div>

          <p>CRAY PARK © 2026</p>
          <span>{t("Version 1.0.0")}</span>

        </div>

      </div>

    </aside>
  );
}
