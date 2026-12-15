const fs = require("node:fs");
const path = require("node:path");
const { importData, prepareImage } = require("./storage");

async function main() {
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
    throw new Error("DATABASE_URL təyin edilməlidir.");
  }

  const file = process.argv[2] || path.join(__dirname, "data.json");
  const uploads = process.argv[3] || path.join(__dirname, "uploads");
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  if (!Array.isArray(data.users) || !Array.isArray(data.cars)) {
    throw new Error("JSON faylında istifadəçi və avtomobil siyahıları olmalıdır.");
  }

  delete data.undoEntries;
  const images = [];

  for (const car of data.cars) {
    if (!car.imageUrl) continue;
    const original = /^\/uploads\/([^/]+)$/.exec(car.imageUrl);
    if (!original || !car.ownerId || original[1] === "." || original[1] === "..") {
      throw new Error("Avtomobil şəklinin ünvanı yerli uploads yolu olmalıdır.");
    }
    const image = prepareImage(fs.readFileSync(path.join(uploads, original[1])), car.ownerId);
    images.push(image);
    car.imageUrl = `/api/images/${image.id}`;
  }

  await importData(data, images);
  console.log(`İdxal tamamlandı. Hesablar ${data.users.length}, avtomobillər ${data.cars.length}, şəkillər ${images.length}.`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
