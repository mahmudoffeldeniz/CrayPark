import { t } from "../i18n";
import { BACKEND_ORIGIN } from "../services/apiOrigin";

import React, { useState } from 'react';

import CarDetails, {
  parseExpenses,
  formatMoney,
  formatDate
} from './CarDetails';

export default function CarCard({
  car,
  meId,
  onEdit,
  onDelete
}) {
  const [failedImage, setFailedImage] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  const expenses = parseExpenses(car.expenses);

  const total = expenses.reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0
  );

  return (
    <>

      <div className="car-card">

        <div className="car-image">

          {car.imageUrl && failedImage !== car.imageUrl ? (
            <img
              src={`${BACKEND_ORIGIN}${car.imageUrl}`}
              alt={car.title}
              onError={() => setFailedImage(car.imageUrl)}
            />
          ) : (
            <div className="car-placeholder">
              <span>🚘</span>
              <small>{t("Şəkil mövcud deyil")}</small>
            </div>
          )}

          {/* Hover button */}

          <button
            type="button"
            className="nv-detail-trigger"
            onClick={() => setShowDetails(true)}
          >
            {t("Ətraflı bax ↗")}
          </button>

        </div>

        <div className="car-content">

          <h3>{car.title}</h3>

          <div className="expense-heading">
            <span>{t("Ümumi xərc")}</span>
            <span>{formatMoney(total)}</span>
          </div>

          {expenses.length > 0 ? (

            <div className="expense-list">

              {expenses.map((expense, index) => (

                <div
                  className="expense-item"
                  key={expense.id || index}
                >

                  <div>
                    <span>
                      {expense.title || t("Digər xərc")}
                    </span>

                    <small style={{
                      display: 'block',
                      fontSize: '11px',
                      marginTop: '4px'
                    }}>
                      {formatDate(expense.createdAt)}
                    </small>
                  </div>

                  <strong>
                    {formatMoney(expense.amount)}
                  </strong>

                </div>

              ))}

            </div>

          ) : (

            <p className="no-expenses">
              {t("Hələ xərc qeydə alınmayıb.")}
            </p>

          )}

          <div className="car-footer">

            <span>
              {formatDate(car.createdAt)}
            </span>

            {meId && meId === car.ownerId && (

              <div className="car-actions">

                <button
                  type="button"
                  onClick={() => onEdit(car)}
                >
                  {t("Redaktə")}
                </button>

                <button
                  type="button"
                  onClick={() => onDelete(car.id)}
                >
                  {t("Sil")}
                </button>

              </div>

            )}

          </div>

        </div>

      </div>

      {/* Fullscreen details modal */}

      {showDetails && (
        <CarDetails
          car={car}
          onClose={() => setShowDetails(false)}
        />
      )}

    </>
  );
}
