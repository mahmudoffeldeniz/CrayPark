
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const cors = require("cors");
const { randomUUID } = require("node:crypto");
const registerIncomeRoutes = require("./routes/income");
const registerServiceRoutes = require("./routes/service");
const {
  hosted, persistentImages, uploadDir, loadData, saveData, prepareImage, loadImage,
} = require("./storage");

// =====================================
// CRAY PARK - CONFIGURATION
// =====================================

const JWT_SECRET = process.env.JWT_SECRET || (hosted ? null : "change_this_secret_in_prod");
const IMAGE_SESSION_COOKIE = "cray_image_session";

// =====================================
// EXPRESS
// =====================================

const app = express();


if (!hosted) {
  app.use(cors({ exposedHeaders: ["X-Undo-Token"] }));
  app.use("/uploads", express.static(uploadDir));
}
app.use(express.json());

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  if (!JWT_SECRET) return res.status(503).json({ message: "JWT_SECRET təyin edilməyib." });
  next();
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1, fields: 2, fieldSize: 256 * 1024 },
});
const imageCookieOptions = {
  httpOnly: true,
  secure: hosted,
  sameSite: "strict",
  path: "/api",
};

if (persistentImages) {
  app.get("/api/images/:id", async (req, res) => {
    const cookie = (req.headers.cookie || "").split(/;\s*/)
      .find(item => item.startsWith(IMAGE_SESSION_COOKIE + "="));
    const token = cookie?.slice(IMAGE_SESSION_COOKIE.length + 1);
    let user;
    try {
      user = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.sendStatus(401);
    }

    const image = await loadImage(req.params.id, user.id);
    if (!image) return res.sendStatus(404);
    res.set("X-Content-Type-Options", "nosniff").type(image.mime_type).send(image.content);
  });

}

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie(IMAGE_SESSION_COOKIE, imageCookieOptions).sendStatus(204);
});

function imageUrl(id) {
  return persistentImages ? `/api/images/${id}` : `/uploads/${id}`;
}

// =====================================
// AUTH MIDDLEWARE
// =====================================

function authRequired(req, res, next) {
  const header = req.headers.authorization;

  if (!header || !/^Bearer\s+\S+$/i.test(header)) {
    return res.status(401).json({
      message: "Sistemə daxil olmalısınız",
    });
  }

  const token = header.split(/\s+/)[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET);

    req.user = payload;

    next();
  } catch (e) {
    return res.status(401).json({
      message: "Sessiya etibarsızdır",
    });
  }
}

// =====================================
// REGISTER
// =====================================

app.post("/api/auth/register", async (req, res) => {
  if (hosted) return res.sendStatus(404);
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: "Email & password required",
    });
  }

  const data = await loadData();

  if (data.users.find(u => u.email === email)) {
    return res.status(400).json({
      message: "User exists",
    });
  }

  const hashed = await bcrypt.hash(password, 10);

  const user = {
    id: randomUUID(),
    email,
    password: hashed,
  };

  data.users.push(user);

  await saveData(data);

  res.json({
    message: "ok",
  });
});

// =====================================
// LOGIN
// =====================================

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({ message: "Invalid credentials" });
  }

  const data = await loadData();
  let user = data.users.find(item => item.email === email);

  // Provision the first hosted account using the configured credentials.
  if (!user && hosted && data.users.length === 0 &&
      process.env.CRAY_ADMIN_EMAIL && process.env.CRAY_ADMIN_PASSWORD &&
      email === process.env.CRAY_ADMIN_EMAIL && password === process.env.CRAY_ADMIN_PASSWORD &&
      password.length >= 8 && Buffer.byteLength(password, "utf8") <= 72) {
    user = { id: randomUUID(), email, password: await bcrypt.hash(password, 10) };
    data.users.push(user);
    await saveData(data);
  }

  if (!user) {
    return res.status(400).json({
      message: "Invalid credentials",
    });
  }

  const match = await bcrypt.compare(
    password,
    user.password
  );

  if (!match) {
    return res.status(400).json({
      message: "Invalid credentials",
    });
  }

  const session = createSession(user);
  if (persistentImages) {
    res.cookie(IMAGE_SESSION_COOKIE, session.token, { ...imageCookieOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
  }
  res.json(session);
});

function createSession(user) {
  const token = jwt.sign(
    {
      id: user.id,
      email: user.email,
    },
    JWT_SECRET,
    {
      expiresIn: "7d",
    }
  );

  return { token, user: { id: user.id, email: user.email } };
}

// =====================================
// CARS - GET ALL
// =====================================

const saveWithUndo = require("./routes/undo")(app, {
  authRequired, loadData, saveData,
});

app.get("/api/cars", (req, res, next) => {
  if (!hosted) return next();
  if (!req.headers.authorization) return res.json([]);
  return authRequired(req, res, next);
}, async (req, res) => {
  const data = await loadData();
  res.json(hosted ? data.cars.filter(car => car.ownerId === req.user.id) : data.cars);
});

// =====================================
// CARS - CREATE
// =====================================

app.post(
  "/api/cars",
  authRequired,
  upload.single("image"),
  async (req, res) => {

    const { title, expenses } = req.body;

    const data = await loadData();

    const image = req.file && prepareImage(req.file.buffer, req.user.id);
    const car = {
      id: randomUUID(),

      title: title || "No title",

      expenses: expenses || "",

      imageUrl: image ? imageUrl(image.id) : null,

      ownerId: req.user.id,

      createdAt: new Date().toISOString(),
    };

    data.cars.unshift(car);

    await saveWithUndo(req, res, data, "cars", car.id, image);

    res.json(car);
  }
);

// =====================================
// CARS - UPDATE
// =====================================

app.put(
  "/api/cars/:id",
  authRequired,
  upload.single("image"),
  async (req, res) => {

    const { id } = req.params;
    const { title, expenses } = req.body;

    const data = await loadData();

    const car = data.cars.find(
      c => c.id === id
    );

    if (!car) {
      return res.status(404).json({
        message: "Avtomobil tapılmadı",
      });
    }

    if (car.ownerId !== req.user.id) {
      return res.status(403).json({
        message: "İcazəniz yoxdur",
      });
    }

    car.title = title ?? car.title;
    car.expenses = expenses ?? car.expenses;

    const image = req.file && prepareImage(req.file.buffer, req.user.id);
    if (image) car.imageUrl = imageUrl(image.id);

    await saveWithUndo(req, res, data, "cars", car.id, image);

    res.json(car);
  }
);

// =====================================
// CARS - DELETE
// =====================================

app.delete(
  "/api/cars/:id",
  authRequired,
  async (req, res) => {

    const { id } = req.params;

    const data = await loadData();

    const index = data.cars.findIndex(
      c => c.id === id
    );

    if (index === -1) {
      return res.status(404).json({
        message: "Avtomobil tapılmadı",
      });
    }

    const car = data.cars[index];

    if (car.ownerId !== req.user.id) {
      return res.status(403).json({
        message: "İcazəniz yoxdur",
      });
    }

    // Avtomobil silindikdə sürücü silinmir.
    // Yalnız avtomobil təyinatı ləğv olunur.

    data.drivers.forEach(driver => {
      if (driver.ownerId === req.user.id && driver.carId === id) {
        driver.carId = null;

        driver.updatedAt =
          new Date().toISOString();
      }
    });

    data.cars.splice(index, 1);

    await saveWithUndo(req, res, data, "cars", id);

    res.json({
      message: "deleted",
    });
  }
);

// =====================================
// DRIVERS - VALIDATION
// =====================================

function validateDriver(body, data, userId) {

  if (!body || typeof body !== "object") {
    return {
      error: "Məlumatlar düzgün deyil",
    };
  }

  const textFields = {
    firstName: 100,
    lastName: 100,
    phone: 50,
    identityNumber: 50,
    licenseNumber: 50,
    licenseCategory: 30,
    startDate: 10,
    notes: 2000,
  };

  const clean = {};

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

  // Required fields

  if (!clean.firstName || !clean.lastName) {
    return {
      error: "Ad və soyad mütləq daxil edilməlidir",
    };
  }

  if (!clean.phone) {
    return {
      error: "Telefon nömrəsi mütləq daxil edilməlidir",
    };
  }

  // Start date

  if (clean.startDate) {
    const date = new Date(
      `${clean.startDate}T00:00:00Z`
    );

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(clean.startDate) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== clean.startDate
    ) {
      return {
        error: "İşə başlama tarixi düzgün deyil",
      };
    }
  }

  // Daily plan

  const rawPlan = body.dailyPlan;

  if (
    rawPlan === undefined ||
    rawPlan === null ||
    rawPlan === ""
  ) {
    clean.dailyPlan = 0;
  } else {

    if (
      typeof rawPlan !== "number" &&
      typeof rawPlan !== "string"
    ) {
      return {
        error: "Gündəlik plan düzgün deyil",
      };
    }

    clean.dailyPlan = Number(rawPlan);
  }

  if (
    !Number.isFinite(clean.dailyPlan) ||
    clean.dailyPlan < 0
  ) {
    return {
      error: "Gündəlik plan mənfi ola bilməz",
    };
  }

  // Status

  clean.status = body.status ?? "active";

  if (!["active", "passive"].includes(clean.status)) {
    return {
      error: "Sürücü statusu düzgün deyil",
    };
  }

  // Assigned car

  clean.carId = body.carId || null;

  if (clean.carId) {

    const car = data.cars.find(
      c =>
        c.id === clean.carId &&
        c.ownerId === userId
    );

    if (!car) {
      return {
        error: "Seçilmiş avtomobil tapılmadı və ya icazəniz yoxdur",
      };
    }
  }

  return {
    value: clean,
  };
}

// =====================================
// DRIVERS - GET ALL
// =====================================

app.get(
  "/api/drivers",
  authRequired,
  async (req, res) => {

    const data = await loadData();

    // Yalnız hesabın öz sürücüləri

    const drivers = data.drivers.filter(
      driver => driver.ownerId === req.user.id
    );

    res.json(drivers);
  }
);

// =====================================
// DRIVERS - GET SINGLE
// =====================================

app.get(
  "/api/drivers/:id",
  authRequired,
  async (req, res) => {

    const data = await loadData();

    const driver = data.drivers.find(
      d =>
        d.id === req.params.id &&
        d.ownerId === req.user.id
    );

    if (!driver) {
      return res.status(404).json({
        message: "Sürücü tapılmadı",
      });
    }

    res.json(driver);
  }
);

// =====================================
// DRIVERS - CREATE
// =====================================

app.post(
  "/api/drivers",
  authRequired,
  async (req, res) => {

    const data = await loadData();

    const result = validateDriver(
      req.body,
      data,
      req.user.id
    );

    if (result.error) {
      return res.status(400).json({
        message: result.error,
      });
    }

    const driver = {
      id: randomUUID(),

      ...result.value,

      ownerId: req.user.id,

      createdAt: new Date().toISOString(),

      updatedAt: new Date().toISOString(),
    };

    data.drivers.unshift(driver);

    await saveWithUndo(req, res, data, "drivers", driver.id);

    res.status(201).json(driver);
  }
);

// =====================================
// DRIVERS - UPDATE
// =====================================

app.put(
  "/api/drivers/:id",
  authRequired,
  async (req, res) => {

    const data = await loadData();

    const driver = data.drivers.find(
      d =>
        d.id === req.params.id &&
        d.ownerId === req.user.id
    );

    if (!driver) {
      return res.status(404).json({
        message: "Sürücü tapılmadı",
      });
    }

    const result = validateDriver(
      {
        ...driver,
        ...req.body,
      },
      data,
      req.user.id
    );

    if (result.error) {
      return res.status(400).json({
        message: result.error,
      });
    }

    Object.assign(
      driver,
      result.value,
      {
        updatedAt: new Date().toISOString(),
      }
    );

    await saveWithUndo(req, res, data, "drivers", driver.id);

    res.json(driver);
  }
);

// =====================================
// DRIVERS - DELETE
// =====================================

app.delete(
  "/api/drivers/:id",
  authRequired,
  async (req, res) => {

    const data = await loadData();

    const index = data.drivers.findIndex(
      d =>
        d.id === req.params.id &&
        d.ownerId === req.user.id
    );

    if (index === -1) {
      return res.status(404).json({
        message: "Sürücü tapılmadı",
      });
    }

    data.drivers.splice(index, 1);

    await saveWithUndo(req, res, data, "drivers", req.params.id);

    res.json({
      message: "Sürücü uğurla silindi",
    });
  }
);

// =====================================
// SERVER STATUS
// =====================================

app.get("/api/health", async (req, res) => {
  await loadData();
  res.json({
    system: "CRAY PARK",
    status: "online",
    version: "1.0.0",
  });
});

// =====================================
// INCOME MANAGEMENT ROUTES
// =====================================


// =====================================
// INCOME MANAGEMENT ROUTES
// =====================================

registerIncomeRoutes(app, {
  loadData,
  saveWithUndo,
  authRequired,
});

// =====================================
// SERVICE MANAGEMENT ROUTES
// =====================================

registerServiceRoutes(app, {
  loadData,
  saveWithUndo,
  authRequired,
});


// =====================================
// UPDATE SIGN-IN DETAILS
// =====================================

app.put("/api/auth/change-password", authRequired, (req, res) => (
  updateCredentials(req, res, true)
));

app.put("/api/auth/change-credentials", authRequired, (req, res) => (
  updateCredentials(req, res, false)
));

async function updateCredentials(req, res, passwordOnly) {
  const { currentPassword, newPassword, newEmail } = req.body || {};
  const changePassword = passwordOnly || newPassword !== undefined;
  const email = !passwordOnly && typeof newEmail === "string" ? newEmail.trim() : "";

  if (changePassword && (
    typeof newPassword !== "string" ||
    newPassword.length < 8 ||
    Buffer.byteLength(newPassword, "utf8") > 72
  )) {
    return res.status(400).json({
      message: "Yeni şifrə minimum 8 simvoldan ibarət olmalıdır və 72 baytı keçməməlidir",
    });
  }

  if (!passwordOnly && newEmail !== undefined && (
    email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)
  )) {
    return res.status(400).json({ message: "Düzgün e-poçt ünvanı daxil edin." });
  }

  if (typeof currentPassword !== "string" || !currentPassword) {
    return res.status(400).json({ message: "Cari şifrə düzgün deyil" });
  }

  const data = await loadData();
  const user = data.users.find(item => item.id === req.user.id);

  if (!user) {
    return res.status(404).json({ message: "İstifadəçi tapılmadı" });
  }

  if (!(await bcrypt.compare(currentPassword, user.password))) {
    return res.status(400).json({ message: "Cari şifrə düzgün deyil" });
  }

  const changeEmail = email && email !== user.email;
  if (!changeEmail && !changePassword) {
    return res.status(400).json({ message: "Yeni e-poçt və ya yeni şifrə daxil edin." });
  }

  if (changeEmail && data.users.some(item =>
    item.id !== user.id && typeof item.email === "string" &&
    item.email.toLowerCase() === email.toLowerCase()
  )) {
    return res.status(409).json({ message: "Bu e-poçt ünvanı artıq istifadə olunur." });
  }

  if (changePassword && await bcrypt.compare(newPassword, user.password)) {
    return res.status(400).json({ message: "Yeni şifrə fərqli olmalıdır" });
  }

  if (changePassword) user.password = await bcrypt.hash(newPassword, 10);
  if (changeEmail) user.email = email;
  await saveData(data);

  if (passwordOnly) {
    return res.json({ message: "Şifrə uğurla dəyişdirildi" });
  }

  res.json({ ...createSession(user), message: "Giriş məlumatları yeniləndi." });
}

// =====================================
// ERROR HANDLER
// =====================================


app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ message: "Şəkil yüklənmədi. Fayl 4 MB həddini keçməməlidir." });
  }
  if ([400, 409].includes(err.status)) {
    return res.status(err.status).json({ message: err.message });
  }
  console.error(err);

  res.status(err.status === 503 ? 503 : 500).json({
    message: "Server xətası baş verdi",
  });
});

// =====================================
// START SERVER
// =====================================

const PORT = process.env.PORT || 4000;

if (require.main === module) {
  app.listen(PORT, () => console.log(`CRAY PARK: http://localhost:${PORT}`));
}

module.exports = app;
