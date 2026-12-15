const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const hosted = Boolean(process.env.VERCEL || process.env.CRAY_HOSTED);
const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const dataFile = process.env.CRAY_DATA_FILE || path.join(__dirname, "data.json");
const uploadDir = process.env.CRAY_UPLOAD_DIR || path.join(__dirname, "uploads");
const revisions = new WeakMap();
let localRevision = 0;
let pool;
let initialization;

function emptyData() {
  return { users: [], cars: [], drivers: [], payments: [], serviceRecords: [] };
}

function database() {
  if (!connectionString) {
    throw Object.assign(new Error("DATABASE_URL is required on Vercel"), { status: 503 });
  }
  if (!pool) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString, max: 3, idleTimeoutMillis: 5000, allowExitOnIdle: true });
    pool.on("error", error => console.error("PostgreSQL connection:", error.message));
  }
  return pool;
}

async function initializeDatabase() {
  if (!initialization) {
    initialization = (async () => {
      const client = await database().connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(78431722)");
        await client.query(`
          CREATE TABLE IF NOT EXISTS cray_state (
            id integer PRIMARY KEY,
            revision bigint NOT NULL DEFAULT 0,
            data jsonb NOT NULL
          );
          CREATE TABLE IF NOT EXISTS cray_images (
            id text PRIMARY KEY,
            owner_id text NOT NULL,
            mime_type text NOT NULL,
            content bytea NOT NULL
          );
        `);
        await client.query(
          "INSERT INTO cray_state (id, data) VALUES (1, $1) ON CONFLICT DO NOTHING",
          [emptyData()]
        );
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    })().catch(error => {
      initialization = undefined;
      throw error;
    });
  }
  await initialization;
}

async function loadData() {
  let data;
  let revision;
  if (hosted || connectionString) {
    await initializeDatabase();
    const result = await database().query("SELECT data, revision FROM cray_state WHERE id = 1");
    ({ data, revision } = result.rows[0]);
  } else {
    data = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, "utf8")) : emptyData();
    revision = localRevision;
  }
  for (const key of Object.keys(emptyData())) data[key] ??= [];
  revisions.set(data, revision);
  return data;
}

function writeLocal(data, image) {
  const tempPath = `${dataFile}.${randomUUID()}.tmp`;
  let imagePath;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), { flag: "wx", mode: 0o600 });
    if (image) {
      fs.mkdirSync(uploadDir, { recursive: true });
      imagePath = path.join(uploadDir, image.id);
      fs.writeFileSync(imagePath, image.content, { flag: "wx", mode: 0o600 });
    }
    fs.renameSync(tempPath, dataFile);
  } catch (error) {
    fs.rmSync(tempPath, { force: true });
    if (imagePath) fs.rmSync(imagePath, { force: true });
    throw error;
  }
}

async function saveData(data, image) {
  const revision = revisions.get(data);
  const conflict = () => Object.assign(new Error("Məlumat yenilənib. Yenidən cəhd edin."), { status: 409 });

  if (hosted || connectionString) {
    await initializeDatabase();
    const params = [data, revision];
    const update = "UPDATE cray_state SET data = $1, revision = revision + 1 WHERE id = 1 AND revision = $2 RETURNING id";
    const result = image
      ? await database().query(
          `WITH changed AS (${update})
           INSERT INTO cray_images (id, owner_id, mime_type, content)
           SELECT $3, $4, $5, $6 FROM changed RETURNING id`,
          [...params, image.id, image.ownerId, image.mimeType, image.content]
        )
      : await database().query(update, params);
    if (result.rowCount !== 1) throw conflict();
    return;
  }

  if (revision !== localRevision) throw conflict();
  writeLocal(data, image);
  localRevision += 1;
}

const imageTypes = [
  ["jpg", "image/jpeg", bytes => bytes.length > 2 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255],
  ["png", "image/png", bytes => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))],
  ["webp", "image/webp", bytes => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP"],
  ["gif", "image/gif", bytes => ["GIF87a", "GIF89a"].includes(bytes.toString("ascii", 0, 6))],
];

function prepareImage(content, ownerId) {
  const type = imageTypes.find(([, , matches]) => matches(content));
  if (!type || content.length > 4 * 1024 * 1024) {
    throw Object.assign(new Error("4 MB-dan kiçik JPG, PNG, WebP və ya GIF şəkli seçin."), { status: 400 });
  }
  const [extension, mimeType] = type;
  return { id: `${randomUUID()}.${extension}`, ownerId, mimeType, content };
}

async function loadImage(id, ownerId) {
  const result = await database().query(
    "SELECT mime_type, content FROM cray_images WHERE id = $1 AND owner_id = $2",
    [id, ownerId]
  );
  return result.rows[0];
}

async function importData(data, images) {
  await initializeDatabase();
  const client = await database().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      "UPDATE cray_state SET data = $1, revision = 1 WHERE id = 1 AND revision = 0 RETURNING id",
      [data]
    );
    if (!result.rowCount) throw new Error("Vercel bazasında artıq məlumat var. İdxal dayandırıldı.");
    for (const image of images) {
      await client.query("INSERT INTO cray_images VALUES ($1, $2, $3, $4)",
        [image.id, image.ownerId, image.mimeType, image.content]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  hosted, persistentImages: Boolean(hosted || connectionString), uploadDir,
  loadData, saveData, prepareImage, loadImage, importData,
};
