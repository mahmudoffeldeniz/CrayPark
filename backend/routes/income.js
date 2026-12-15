
const { randomUUID } = require("node:crypto");

// =====================================
// CRAY PARK - INCOME MANAGEMENT
// =====================================

// BAKU DATE

function getToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Baku",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find(p => p.type === "year").value;
  const month = parts.find(p => p.type === "month").value;
  const day = parts.find(p => p.type === "day").value;

  return `${year}-${month}-${day}`;
}

// DATE VALIDATION

function isValidDate(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

// MONEY VALIDATION
// Hesablamalar qəpiklə aparılır.

function toCents(value) {
  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return null;
  }

  const text = String(value).trim();

  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    return null;
  }

  const number = Number(text);

  if (
    !Number.isFinite(number) ||
    number < 0 ||
    number > 1000000
  ) {
    return null;
  }

  return Math.round(number * 100);
}

// PAYMENT CALCULATION

function calculatePayment(expectedAmount, paidAmount) {
  const expected = toCents(expectedAmount);
  const paid = toCents(paidAmount);

  const debt = Math.max(0, expected - paid);
  const overpayment = Math.max(0, paid - expected);

  let status = "paid";

  if (paid < expected) {
    status = paid === 0 ? "unpaid" : "partial";
  }

  return {
    expectedAmount: expected / 100,
    paidAmount: paid / 100,
    debt: debt / 100,
    overpayment: overpayment / 100,
    status,
  };
}

// =====================================
// REGISTER INCOME ROUTES
// =====================================

module.exports = function registerIncomeRoutes(
  app,
  { loadData, saveWithUndo, authRequired }
) {

  // =====================================
  // GET ALL PAYMENTS
  // =====================================

  app.get("/api/income", authRequired, async (req, res) => {
    const data = await loadData();

    const payments = data.payments
      .filter(payment => payment.ownerId === req.user.id)
      .sort((a, b) =>
        b.date.localeCompare(a.date) ||
        b.createdAt.localeCompare(a.createdAt)
      );

    res.set("Cache-Control", "no-store");
    res.json(payments);
  });

  // =====================================
  // GET SINGLE PAYMENT
  // =====================================

  app.get("/api/income/:id", authRequired, async (req, res) => {
    const data = await loadData();

    const payment = data.payments.find(
      item =>
        item.id === req.params.id &&
        item.ownerId === req.user.id
    );

    if (!payment) {
      return res.status(404).json({
        message: "Ödəniş tapılmadı",
      });
    }

    res.set("Cache-Control", "no-store");
    res.json(payment);
  });

  // =====================================
  // CREATE PAYMENT
  // =====================================

  app.post("/api/income", authRequired, async (req, res) => {
    const {
      driverId,
      date,
      expectedAmount,
      paidAmount,
      notes,
    } = req.body || {};

    const data = await loadData();

    // DRIVER

    const driver = data.drivers.find(
      item =>
        item.id === driverId &&
        item.ownerId === req.user.id
    );

    if (!driver) {
      return res.status(404).json({
        message: "Sürücü tapılmadı",
      });
    }

    // DATE

    const paymentDate = date ?? getToday();

    if (!isValidDate(paymentDate)) {
      return res.status(400).json({
        message: "Tarix düzgün deyil",
      });
    }

    if (paymentDate > getToday()) {
      return res.status(400).json({
        message: "Gələcək tarixə ödəniş əlavə edilə bilməz",
      });
    }

    if (
      driver.startDate &&
      paymentDate < driver.startDate
    ) {
      return res.status(400).json({
        message: "Tarix sürücünün işə başlama tarixindən əvvəldir",
      });
    }

    // DUPLICATE CHECK

    const existing = data.payments.find(
      item =>
        item.driverId === driverId &&
        item.date === paymentDate &&
        item.ownerId === req.user.id
    );

    if (existing) {
      return res.status(409).json({
        message:
          "Bu sürücü üçün həmin tarixə artıq ödəniş qeydə alınıb. Mövcud qeydi redaktə edin.",
      });
    }

    // PAYMENT AMOUNTS

    const expected =
      expectedAmount ?? driver.dailyPlan ?? 0;

    if (
      toCents(expected) === null ||
      toCents(paidAmount) === null
    ) {
      return res.status(400).json({
        message: "Ödəniş məbləği düzgün deyil",
      });
    }

    // NOTES

    if (
      notes !== undefined &&
      (
        typeof notes !== "string" ||
        notes.length > 2000
      )
    ) {
      return res.status(400).json({
        message: "Əlavə qeydlər düzgün deyil",
      });
    }

    // ASSIGNED CAR

    const car = data.cars.find(
      item =>
        item.id === driver.carId &&
        item.ownerId === req.user.id
    );

    // CALCULATE

    const amounts = calculatePayment(
      expected,
      paidAmount
    );

    // PAYMENT RECORD

    const payment = {
      id: randomUUID(),

      driverId: driver.id,

      driverName:
        `${driver.firstName} ${driver.lastName}`,

      carId: car?.id || null,

      carName: car?.title || "Təyin edilməyib",

      date: paymentDate,

      ...amounts,

      notes: notes?.trim() || "",

      ownerId: req.user.id,

      createdAt: new Date().toISOString(),

      updatedAt: new Date().toISOString(),
    };

    data.payments.unshift(payment);

    await saveWithUndo(req, res, data, "payments", payment.id);

    res.status(201).json(payment);
  });

  // =====================================
  // UPDATE PAYMENT
  // =====================================

  app.put("/api/income/:id", authRequired, async (req, res) => {
    const data = await loadData();

    const payment = data.payments.find(
      item =>
        item.id === req.params.id &&
        item.ownerId === req.user.id
    );

    if (!payment) {
      return res.status(404).json({
        message: "Ödəniş tapılmadı",
      });
    }

    const {
      expectedAmount,
      paidAmount,
      notes,
    } = req.body || {};

    const expected =
      expectedAmount ?? payment.expectedAmount;

    const paid =
      paidAmount ?? payment.paidAmount;

    if (
      toCents(expected) === null ||
      toCents(paid) === null
    ) {
      return res.status(400).json({
        message: "Məbləğ düzgün deyil",
      });
    }

    if (
      notes !== undefined &&
      (
        typeof notes !== "string" ||
        notes.length > 2000
      )
    ) {
      return res.status(400).json({
        message: "Əlavə qeydlər düzgün deyil",
      });
    }

    const amounts = calculatePayment(expected, paid);

    Object.assign(payment, amounts);

    if (notes !== undefined) {
      payment.notes = notes.trim();
    }

    payment.updatedAt = new Date().toISOString();

    await saveWithUndo(req, res, data, "payments", payment.id);

    res.json(payment);
  });

  // =====================================
  // DELETE PAYMENT
  // =====================================

  app.delete("/api/income/:id", authRequired, async (req, res) => {
    const data = await loadData();

    const index = data.payments.findIndex(
      item =>
        item.id === req.params.id &&
        item.ownerId === req.user.id
    );

    if (index === -1) {
      return res.status(404).json({
        message: "Ödəniş tapılmadı",
      });
    }

    data.payments.splice(index, 1);

    await saveWithUndo(req, res, data, "payments", req.params.id);

    res.json({
      message: "Ödəniş uğurla silindi",
    });
  });

};

