
const { randomUUID } = require("node:crypto");

// =====================================
// CRAY PARK - SERVICE & MAINTENANCE
// =====================================

const SERVICE_TYPES = [
  "oil",
  "filter",
  "tires",
  "brakes",
  "engine",
  "repair",
  "inspection",
  "insurance",
  "other",
];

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

// MILEAGE VALIDATION

function parseMileage(value) {
  if (
    value === "" ||
    value === null ||
    value === undefined
  ) {
    return null;
  }

  if (
    typeof value !== "number" &&
    typeof value !== "string"
  ) {
    return NaN;
  }

  if (!/^\d+$/.test(String(value).trim())) {
    return NaN;
  }

  const mileage = Number(value);

  return Number.isInteger(mileage) &&
    mileage >= 0 &&
    mileage <= 10000000
      ? mileage
      : NaN;
}

// =====================================
// VALIDATE SERVICE DATA
// =====================================

function validateService(body) {

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Məlumatlar düzgün deyil" };
  }

  const clean = {};

  const textFields = {
    title: 150,
    provider: 200,
    notes: 2000,
  };

  for (const [field, maxLength] of
    Object.entries(textFields)) {

    const value = body[field] ?? "";

    if (
      typeof value !== "string" ||
      value.trim().length > maxLength
    ) {
      return {
        error: `${field} məlumatı düzgün deyil`,
      };
    }

    clean[field] = value.trim();
  }

  // SERVICE TITLE

  if (!clean.title) {
    return {
      error: "Servisin adı mütləq daxil edilməlidir",
    };
  }

  // SERVICE TYPE

  clean.type = body.type ?? "other";

  if (!SERVICE_TYPES.includes(clean.type)) {
    return {
      error: "Servis növü düzgün deyil",
    };
  }

  // SERVICE DATE

  clean.date = body.date ?? getToday();

  if (!isValidDate(clean.date)) {
    return {
      error: "Servis tarixi düzgün deyil",
    };
  }

  if (clean.date > getToday()) {
    return {
      error: "Görülmüş servis üçün gələcək tarix seçilə bilməz",
    };
  }

  // CURRENT MILEAGE

  clean.mileage = parseMileage(body.mileage);

  if (Number.isNaN(clean.mileage)) {
    return {
      error: "Kilometr göstəricisi düzgün deyil",
    };
  }

  // NEXT SERVICE MILEAGE

  clean.nextMileage = parseMileage(body.nextMileage);

  if (Number.isNaN(clean.nextMileage)) {
    return {
      error: "Növbəti servis kilometri düzgün deyil",
    };
  }

  if (
    clean.mileage !== null &&
    clean.nextMileage !== null &&
    clean.nextMileage <= clean.mileage
  ) {
    return {
      error: "Növbəti servis kilometri cari kilometrdən böyük olmalıdır",
    };
  }

  // NEXT SERVICE DATE

  clean.nextDate = body.nextDate ?? "";

  if (clean.nextDate !== "") {

    if (!isValidDate(clean.nextDate)) {
      return {
        error: "Növbəti servis tarixi düzgün deyil",
      };
    }

    if (clean.nextDate < clean.date) {
      return {
        error: "Növbəti servis tarixi cari servis tarixindən əvvəl ola bilməz",
      };
    }
  }

  // SERVICE COST

  const rawCost = body.cost ?? 0;

  if (
    (
      typeof rawCost !== "number" &&
      typeof rawCost !== "string"
    ) ||
    !/^\d+(\.\d{1,2})?$/.test(
      String(rawCost).trim()
    )
  ) {
    return {
      error: "Servis məbləği düzgün deyil",
    };
  }

  const cost = Number(rawCost);

  if (
    !Number.isFinite(cost) ||
    cost < 0 ||
    cost > 1000000
  ) {
    return {
      error: "Servis məbləği düzgün deyil",
    };
  }

  clean.cost = Math.round(cost * 100) / 100;

  return {
    value: clean,
  };
}

// =====================================
// SERVICE API ROUTES
// =====================================

module.exports = function registerServiceRoutes(
  app,
  { loadData, saveWithUndo, authRequired }
) {

  // =====================================
  // GET ALL SERVICE RECORDS
  // =====================================

  app.get("/api/service", authRequired, async (req, res) => {

    const data = await loadData();

    const records = (data.serviceRecords ?? [])
      .filter(
        item => item.ownerId === req.user.id
      )
      .sort((a, b) =>
        b.date.localeCompare(a.date) ||
        b.createdAt.localeCompare(a.createdAt)
      );

    res.set("Cache-Control", "no-store");

    res.json(records);
  });

  // =====================================
  // GET SINGLE SERVICE RECORD
  // =====================================

  app.get("/api/service/:id", authRequired, async (req, res) => {

    const data = await loadData();

    const record = (data.serviceRecords ?? []).find(
      item =>
        item.id === req.params.id &&
        item.ownerId === req.user.id
    );

    if (!record) {
      return res.status(404).json({
        message: "Servis qeydi tapılmadı",
      });
    }

    res.set("Cache-Control", "no-store");

    res.json(record);
  });

  // =====================================
  // CREATE SERVICE RECORD
  // =====================================

  app.post("/api/service", authRequired, async (req, res) => {

    const data = await loadData();

    const car = data.cars.find(
      item =>
        item.id === req.body?.carId &&
        item.ownerId === req.user.id
    );

    if (!car) {
      return res.status(404).json({
        message: "Avtomobil tapılmadı və ya icazəniz yoxdur",
      });
    }

    const result = validateService(req.body);

    if (result.error) {
      return res.status(400).json({
        message: result.error,
      });
    }

    const record = {
      id: randomUUID(),

      carId: car.id,

      carName: car.title,

      ...result.value,

      ownerId: req.user.id,

      createdAt: new Date().toISOString(),

      updatedAt: new Date().toISOString(),
    };

    if (data.serviceRecords === undefined) {
      data.serviceRecords = [];
    }

    data.serviceRecords.unshift(record);

    await saveWithUndo(req, res, data, "serviceRecords", record.id);

    res.status(201).json(record);
  });

  // =====================================
  // UPDATE SERVICE RECORD
  // =====================================

  app.put("/api/service/:id", authRequired, async (req, res) => {

    const data = await loadData();

    const record = (data.serviceRecords ?? []).find(
      item =>
        item.id === req.params.id &&
        item.ownerId === req.user.id
    );

    if (!record) {
      return res.status(404).json({
        message: "Servis qeydi tapılmadı",
      });
    }

    if (
      req.body?.carId !== undefined &&
      req.body.carId !== record.carId
    ) {
      return res.status(400).json({
        message: "Servis qeydinin avtomobili dəyişdirilə bilməz",
      });
    }

    const result = validateService({
      ...record,
      ...req.body,
    });

    if (result.error) {
      return res.status(400).json({
        message: result.error,
      });
    }

    Object.assign(
      record,
      result.value,
      {
        updatedAt: new Date().toISOString(),
      }
    );

    await saveWithUndo(req, res, data, "serviceRecords", record.id);

    res.json(record);
  });

  // =====================================
  // DELETE SERVICE RECORD
  // =====================================

  app.delete("/api/service/:id", authRequired, async (req, res) => {

    const data = await loadData();

    const records = data.serviceRecords ?? [];

    const index = records.findIndex(
      item =>
        item.id === req.params.id &&
        item.ownerId === req.user.id
    );

    if (index === -1) {
      return res.status(404).json({
        message: "Servis qeydi tapılmadı",
      });
    }

    records.splice(index, 1);

    data.serviceRecords = records;

    await saveWithUndo(req, res, data, "serviceRecords", req.params.id);

    res.json({
      message: "Servis qeydi uğurla silindi",
    });
  });

};
