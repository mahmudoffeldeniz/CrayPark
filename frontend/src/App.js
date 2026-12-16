import { useFeedback } from "./components/Feedback";
import { t, language, changeLanguage } from "./i18n";
import { BACKEND_ORIGIN } from "./services/apiOrigin";

import React, { useEffect, useRef, useState } from "react";
import "bootstrap/dist/css/bootstrap.min.css";

import {
  Menu,
  Sun,
  Moon,
  LogIn,
  LogOut,
  Construction,
} from "lucide-react";

import LanguagePicker from "./components/LanguagePicker";
import BrandLogo from "./components/BrandLogo";
import Sidebar from "./components/Sidebar";
import LoginModal from "./components/LoginModal";
import AddCarModal from "./components/AddCarModal";
import Cars from "./pages/Cars";
import axios from "axios";
import Dashboard from "./pages/Dashboard";
import Expenses from "./pages/Expenses";
import Drivers from "./pages/Drivers";
import Income from "./pages/Income";
import Service from "./pages/Service";
import DashboardFinance from "./components/DashboardFinance";
import Settings from "./pages/Settings";
import "./App.css";

const API_URL = `${BACKEND_ORIGIN}/api`;

const pageTitles = {
  dashboard: "Dashboard",
  cars: "Avtomobillər",
  drivers: "Sürücülər",
  expenses: "Xərclər",
  income: "Gəlirlər",
  service: "Servis və təmir",

  settings: "Tənzimləmələr",
};

function getExpenses(car) {
  try {
    const expenses =
      typeof car.expenses === "string"
        ? JSON.parse(car.expenses)
        : car.expenses;

    return Array.isArray(expenses) ? expenses : [];
  } catch {
    return [];
  }
}

function formatMoney(amount) {
  return `${Number(amount || 0).toFixed(2)} AZN`;
}

function App() {
  const { confirmDelete, notify, revision, clearScope } = useFeedback();
  const [currentLanguage, setCurrentLanguage] = useState(language);

  function handleLanguageChange(code) {
    changeLanguage(code);
    setCurrentLanguage(code);
  }

  const [theme, setTheme] = useState(() =>
    document.documentElement.dataset.bsTheme === "dark" ? "dark" : "light"
  );
  const isDark = theme === "dark";
  const themeLabel = isDark ? t("Açıq rejimə keç") : t("Tünd rejimə keç");

  function toggleTheme() {
    const next = isDark ? "light" : "dark";
    document.documentElement.dataset.bsTheme = next;
    document.documentElement.style.colorScheme = next;
    setTheme(next);
    try {
      localStorage.setItem("cray-theme", next);
    } catch {
      // The current tab still works when storage is disabled.
    }
  }

  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("app_user");

      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() =>
    localStorage.getItem("app_token") || null
  );
  const activeToken = useRef(token);

  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");
  const [carsRetry, setCarsRetry] = useState(0);

  const [activePage, setActivePage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [showLogin, setShowLogin] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [editCar, setEditCar] = useState(null);

  // AUTHORIZATION

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common["Authorization"] =
        `Bearer ${token}`;

      localStorage.setItem("app_token", token);
    } else {
      delete axios.defaults.headers.common["Authorization"];

      localStorage.removeItem("app_token");
    }
  }, [token]);

  // GET CARS

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFetchError("");

    axios.get(`${API_URL}/cars`, { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setCars(Array.isArray(data) ? data : []);
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        setCars([]);
        setFetchError(error.response?.status === 401
          ? "Sessiya etibarsızdır"
          : "Avtomobil məlumatlarını yükləmək mümkün olmadı.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [token, revision, carsRetry]);

  // LOGIN

  const handleLoginClick = () => {
    setShowLogin(true);
  };

  const saveSession = ({ token: authToken, user }) => {
    activeToken.current = authToken;
    setToken(authToken);
    setUser(user);
    localStorage.setItem("app_user", JSON.stringify(user));
  };

  const handleLogged = session => {
    saveSession(session);
    notify("Sistemə daxil oldunuz.");
    setShowLogin(false);
  };

  const handleCredentialsChanged = (session, requestToken) => {
    if (activeToken.current === requestToken) saveSession(session);
  };

  // LOGOUT

  const handleLogout = () => {
    activeToken.current = null;
    clearScope();
    notify("Hesabdan çıxdınız.");
    axios.post(`${API_URL}/auth/logout`).catch(() => {});
    setCars([]);
    setUser(null);
    setToken(null);
    setShowAdd(false);
    setEditCar(null);

    localStorage.removeItem("app_user");
    localStorage.removeItem("app_token");

    delete axios.defaults.headers.common["Authorization"];
  };

  // ADD CAR

  const handleAddCar = () => {
    if (!user || !token) {
      setShowLogin(true);
      return;
    }

    setEditCar(null);
    setShowAdd(true);
  };

  // SAVE CAR

  const handleSavedCar = (response) => {
    const car = response.data;
    notify(editCar ? "Dəyişikliklər yadda saxlanıldı." : "Avtomobil əlavə edildi.", { response, detail: car.title });
    setCars((prev) => {
      const idx = prev.findIndex((c) => c.id === car.id);

      if (idx !== -1) {
        const arr = [...prev];

        arr[idx] = car;

        return arr;
      }

      return [car, ...prev];
    });

    setShowAdd(false);
    setEditCar(null);
  };

  // EDIT CAR

  const handleEdit = (car) => {
    if (!user || !token) return;

    setEditCar(car);
    setShowAdd(true);
  };

  // DELETE CAR

  const handleDelete = id => {
    const car = cars.find(item => item.id === id);
    if (!user || !token || !car) return;

    confirmDelete({
      title: "Avtomobil silinsin?",
      detail: car.title,
      hint: "Avtomobil və ona aid xərclər silinəcək. Sürücü təyinatı ləğv olunacaq.",
      success: "Avtomobil silindi.",
      failure: "Avtomobil silinmədi!",
      onDelete: async () => {
        const response = await axios.delete(`${API_URL}/cars/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setCars(prev => prev.filter(item => item.id !== id));
        return response;
      },
    });
  };

  // PAGE NAVIGATION

  const handleNavigate = (page) => {
    setActivePage(page);
    setSidebarOpen(false);

    window.scrollTo(0, 0);
  };

 // DASHBOARD


const renderDashboard = () => (
  <>
    <Dashboard
      cars={cars}
      user={user}
      loading={loading}
      fetchError={fetchError}
      onAdd={handleAddCar}
      onNavigate={handleNavigate}
    />

    <DashboardFinance
      key={user?.id || "guest"}
      cars={cars}
      user={user}
      token={token}
      loading={loading}
      fetchError={fetchError}
    />
  </>
);



// CARS PAGE

const renderCars = () => (
  <Cars
    cars={cars}
    user={user}
    loading={loading}
    fetchError={fetchError}
    onAdd={handleAddCar}
    onEdit={handleEdit}
    onDelete={handleDelete}
  />
);


  // OTHER PAGES

  const renderComingSoon = () => (
    <div className="cray-page">
      <div className="cray-page-heading">
        <div>
          <span className="cray-eyebrow">
            {t("CRAY PARK MANAGEMENT")}
          </span>

          <h1>{t(pageTitles[activePage])}</h1>
        </div>
      </div>

      <div className="cray-coming-soon">
        <div className="cray-coming-icon">
          <Construction size={45} strokeWidth={1.5} />
        </div>

        <h2>{t(pageTitles[activePage])}</h2>

        <p>{t("Bu bölmə növbəti mərhələdə hazırlanacaq.")}</p>

        <button
          className="cray-secondary-button"
          onClick={() => handleNavigate("dashboard")}
        >
          {t("Dashboard-a qayıt")}
        </button>
      </div>
    </div>
  );

 


const renderPage = () => {
  switch (activePage) {

    case "dashboard":
      return renderDashboard();

    case "cars":
      return renderCars();

    case "drivers":
      return (
        <Drivers
          key={user?.id || "guest"}
          cars={cars}
          user={user}
          token={token}
          onLogin={handleLoginClick}
        />
      );

    case "expenses":
      return (
        <Expenses
          cars={cars}
          user={user}
          token={token}
          loading={loading}
          fetchError={fetchError}
          onEdit={handleEdit}
        />
      );

    case "income":
      return (
        <Income
          key={user?.id || "guest"}
          cars={cars}
          user={user}
          token={token}
          onLogin={handleLoginClick}
          onNavigate={handleNavigate}
        />
      );

      case "service":
  return (
    <Service
      key={user?.id || "guest"}
      cars={cars}
      user={user}
      token={token}
      onLogin={handleLoginClick}
      onNavigate={handleNavigate}
    />
  );

    case "settings":
      return (
        <Settings
          key={user?.id || "guest"}
          user={user}
          token={token}
          onLogin={handleLoginClick}
          onCredentialsChanged={handleCredentialsChanged}
        />
      );

    default:
      return renderComingSoon();
  }
};




  return (
    <div
      className={`cray-app ${
        sidebarOpen ? "cray-sidebar-open" : ""
      }`}
    >
      {/* SIDEBAR */}

      <Sidebar
        activePage={activePage}
        onNavigate={handleNavigate}
        user={user}
        onLogout={handleLogout}
      />

      {/* MAIN CONTENT */}

      <main className="cray-main">

        {/* TOPBAR */}

        <header className="cray-topbar">
          <div className="cray-topbar-left">

            <button
              className="cray-menu-toggle"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label={t("Menyunu aç və ya bağla")}
              aria-expanded={sidebarOpen}
            >
              <Menu size={24} />
            </button>

            <BrandLogo className="cray-topbar-logo" />

            <span className="cray-breadcrumb-divider" aria-hidden="true">
              /
            </span>

            <span className="cray-current-page">
              {t(pageTitles[activePage])}
            </span>
          </div>

          <div className="cray-topbar-right">
            <LanguagePicker
              current={currentLanguage}
              onChange={handleLanguageChange}
            />
            <button
              type="button"
              className="cray-theme-toggle"
              onClick={toggleTheme}
              title={themeLabel}
              aria-label={themeLabel}
            >
              {isDark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            {user ? (
              <>
                <div className="cray-topbar-profile">
                  <div className="cray-user-avatar">
                    {String(
                      user.name || user.email || "A"
                    )
                      .charAt(0)
                      .toUpperCase()}
                  </div>

                  <div className="cray-user-info">
                    <strong>
                      {user.name || user.email || t("Admin")}
                    </strong>

                    <small>{t("İstifadəçi hesabı")}</small>
                  </div>
                </div>

                <button
                  className="cray-topbar-logout"
                  onClick={handleLogout}
                  title={t("Çıxış et")}
                  aria-label={t("Çıxış et")}
                >
                  <LogOut size={19} />
                </button>
              </>
            ) : (
              <button
                className="cray-primary-button"
                onClick={handleLoginClick}
              >
                <LogIn size={18} />
                {t("Daxil ol")}
              </button>
            )}
          </div>
        </header>

        {/* PAGE CONTENT */}

        <div className="cray-main-content">

          {loading && (
            <div className="cray-loading">
              {t("Məlumatlar yüklənir...")}
            </div>
          )}

          {fetchError && (
            <div className="cray-error" role="alert">
              <span>{t(fetchError)}</span>

              <button type="button" onClick={() => setCarsRetry(attempt => attempt + 1)}>
                {t("Yenidən yoxla")}
              </button>
            </div>
          )}

          {renderPage()}

        </div>

        <footer className="cray-main-footer">
          <span>
            {t("© 2026 CRAY PARK. Bütün hüquqlar qorunur.")}
          </span>

          <span>{t("Fleet Management System")}</span>
        </footer>

      </main>

      {/* MODALS */}

      {showLogin && (
        <LoginModal
          onClose={() => setShowLogin(false)}
          onLogged={handleLogged}
        />
      )}

      <AddCarModal
        show={showAdd}
        onClose={() => {
          setShowAdd(false);
          setEditCar(null);
        }}
        onSaved={handleSavedCar}
        initial={editCar}
      />
    </div>
  );
}

export default App;
