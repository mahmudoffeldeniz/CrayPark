// Run with "node seed-demo.js --apply" to populate a local, single-account fleet.
// Without --apply the script only reports the proposed additions.
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const assert = require("node:assert/strict");

const file = path.join(__dirname, "data.json");
const original = fs.readFileSync(file, "utf8");
const data = JSON.parse(original);
assert.equal(data.users.length, 1, "Nümunələr yalnız bir hesablı lokal bazaya əlavə edilir.");
const ownerId = data.users[0].id;
assert(ownerId);
const tables = ["cars", "drivers", "payments", "serviceRecords"];
for (const key of tables) {
  data[key] ??= [];
  if (data[key].some(row => row.demo && row.ownerId === ownerId)) {
    console.log("Nümunə məlumatları artıq mövcuddur.");
    process.exit(0);
  }
}

const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baku" });
const base = Date.parse(today + "T00:00:00Z");
const day = offset => new Date(base + offset * 86400000).toISOString().slice(0, 10);
const stamp = (date, hour = 12) => {
  const time = Date.parse(date + "T00:00:00+04:00") + hour * 3600000;
  return new Date(Math.min(time, Date.now())).toISOString();
};
function row(date) {
  const createdAt = stamp(date);
  return { id: randomUUID(), ownerId, demo: true, createdAt, updatedAt: createdAt };
}

// Reuse local fleet photos when available. A fresh installation may have no uploads.
const fleet = [
  ["Toyota Camry", "1796134174515-ypl48n.avif", 65, 82300],
  ["BMW M4 Cabrio", "1755696809419-xdsiyo.jpg", 110, 46500],
  ["BYD Qin Plus", "1796132827425-ekr6j9.webp", 55, 35700],
  ["Changan UNI-V", "1796134252696-koi0uy.jpg", 60, 52600],
  ["Mercedes-Maybach S-Class", "1755694478449-hzwsq4.webp", 160, 29400],
  ["Changan Eado", "1796134353248-94y5v2.webp", 50, 71900],
  ["BMW 4 Series", "1755694687167-sg2ftk.jpg", 90, 61300],
];
const names = [
  ["Orxan", "Əliyev"], ["Nigar", "Həsənova"], ["Murad", "Qasımov"],
  ["Aysel", "Rzayeva"], ["Tural", "İsmayılov"], ["Emin", "Vəliyev"],
  ["Leyla", "Sadıqova"], ["Samir", "Hüseynov"], ["Rauf", "Məmmədli"],
];
const runningCosts = [
  ["Yanacaq", 64], ["Salonun kimyəvi təmizlənməsi", 75],
  ["Dayanacaq", 25], ["Avtoyuma", 16], ["Şüşəsilənlər", 38],
  ["Yol ödənişi", 12], ["Təkər balansı", 32], ["Diaqnostika", 45],
];
const maintenance = [
  ["oil", "Mühərrik yağı və yağ filtri", 115, 8000, 90],
  ["tires", "Mövsümi təkər dəsti", 390, 30000, 180],
  ["brakes", "Ön əyləc bəndləri", 185, 24000, 180],
  ["filter", "Salon və hava filtrləri", 55, 12000, 120],
  ["inspection", "Texniki baxış", 40, null, 365],
  ["repair", "Asqı sisteminin təmiri", 245, 20000, 150],
  ["insurance", "İcbari sığorta", 95, null, 365],
];
const additions = { cars: [], drivers: [], payments: [], serviceRecords: [] };
let expenseCount = 0;
fleet.forEach(([model, photo, , mileage], i) => {
  const car = {
    ...row(day(-205 - i)), title: model + " · Demo 0" + (i + 1),
    imageUrl: fs.existsSync(path.join(__dirname, "uploads", photo)) ? "/uploads/" + photo : null,
  };
  const expenses = [];
  function expense(title, amount, date) {
    expenses.push({ id: randomUUID(), title, amount, createdAt: stamp(date, 9 + i), demo: true });
  }

  // Include all six calendar months shown on the dashboard.
  for (let m = 0; m < 6; m++) {
    const month = new Date(base);
    month.setUTCDate(1);
    month.setUTCMonth(month.getUTCMonth() - m);
    const last = m ? 27 : new Date(base).getUTCDate();
    for (let j = 0; j < 2; j++) {
      const [title, price] = runningCosts[(i + m * 3 + j * 2) % runningCosts.length];
      month.setUTCDate(1 + ((i * 5 + j * 13 + m) % last));
      expense(title, price + (i * 7 + m * 3 + j) % 9, month.toISOString().slice(0, 10));
    }
  }

  // One oil cycle per car, with a mix of overdue, upcoming and later reminders.
  const dueIn = [-3, 2, 5, 18, 26, 42, 58][i];
  for (const [service, age] of [[0, 90 - dueIn], [1 + i % 6, 112 + i * 3], [1 + (i + 3) % 6, i + 1]]) {
    const [type, title, price, interval, days] = maintenance[service];
    const date = day(-age);
    const reading = mileage - age * (62 + i * 3);
    const cost = price + (i % 3) * 10;
    additions.serviceRecords.push({
      ...row(date), carId: car.id, carName: car.title, date, type, title, cost,
      mileage: reading, nextMileage: interval ? reading + interval : null,
      nextDate: day(days - age), provider: ["Bakı Avto Servis", "Şəhər Auto", "Park Servis"][i % 3],
      notes: "Demo · " + title,
    });
    // The expenses chart reads the car ledger, not the service table.
    expense(title, cost, date);
  }
  expenseCount += expenses.length;
  expenses.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  car.expenses = JSON.stringify(expenses);
  additions.cars.push(car);
});

names.forEach(([firstName, lastName], i) => {
  const car = additions.cars[i];
  const code = String(i + 1).padStart(3, "0");
  const startDate = day(-190 + i);
  const driver = {
    ...row(startDate), firstName, lastName, phone: "+994 00 000 0" + code,
    identityNumber: "DEMO-ID-" + code, licenseNumber: "DEMO-B-" + code,
    licenseCategory: "B", startDate, carId: car?.id ?? null,
    dailyPlan: fleet[i]?.[2] ?? 50, status: car ? "active" : "passive",
    notes: car ? "Demo · " + (i % 2 ? "Axşam növbəsi" : "Səhər növbəsi") : "Demo · Ehtiyat sürücü",
  };
  additions.drivers.push(driver);
  if (!car) return;
  for (let age = 0; age < 35; age++) {
    if ((age + i) % 7 === 6) continue;
    const date = day(-age);
    const expectedAmount = driver.dailyPlan;
    const cycle = (age + i * 5) % 31;
    const paidAmount = cycle === 0 ? 0 : cycle % 11 === 5 ? expectedAmount - 15 :
      cycle % 13 === 10 ? expectedAmount + 10 : expectedAmount;
    additions.payments.push({
      ...row(date), driverId: driver.id, driverName: firstName + " " + lastName,
      carId: car.id, carName: car.title, date, expectedAmount, paidAmount,
      debt: Math.max(0, expectedAmount - paidAmount),
      overpayment: Math.max(0, paidAmount - expectedAmount),
      status: paidAmount === 0 ? "unpaid" : paidAmount < expectedAmount ? "partial" : "paid",
      notes: "Demo · Gündəlik plan",
    });
  }
});

for (const key of tables) {
  data[key].unshift(...additions[key]);
  console.log(key, "+" + additions[key].length, "=", data[key].length);
}
console.log("expenses +" + expenseCount);
if (process.argv.includes("--apply")) {
  const backup = file + ".before-demo-" + Date.now() + ".bak";
  fs.writeFileSync(backup, original, { flag: "wx", mode: 0o600 });
  const temp = file + "." + randomUUID() + ".bak";
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), { flag: "wx", mode: 0o600 });
  assert.equal(fs.readFileSync(file, "utf8") === original, true, "Baza dəyişib. Yazılmadı.");
  fs.renameSync(temp, file);
  console.log("Ehtiyat nüsxə:", path.basename(backup));
}
