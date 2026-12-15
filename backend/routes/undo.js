const { randomUUID } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");

// Keep only touched rows, never a database snapshot or account credentials.
module.exports = function registerUndo(app, { authRequired, loadData, saveData }) {
  async function saveWithUndo(req, res, data, table, id, image) {
    const previous = await loadData();
    const ownerId = req.user.id;
    const changes = [];
    function capture(collection, key) {
      const rows = previous[collection] || [];
      const index = rows.findIndex(row => row.id === key);
      const before = rows[index];
      const after = data[collection].find(row => row.id === key);
      if ([before, after].some(row => row && row.ownerId !== ownerId)) {
        throw new Error("Unexpected record owner");
      }
      changes.push({ collection, key, index, before: structuredClone(before), after: structuredClone(after) });
    }
    capture(table, id);
    if (table === "cars" && !changes[0].after) {
      for (const driver of previous.drivers) {
        if (driver.ownerId === ownerId && driver.carId === id) capture("drivers", driver.id);
      }
    }

    const token = randomUUID();
    const now = Date.now();
    const pending = Object.fromEntries(
      Object.entries(data.undoEntries || {}).filter(([, entry]) => entry.expires > now)
    );
    pending[token] = { ownerId, changes, expires: now + 16000 };
    data.undoEntries = pending;
    await saveData(data, image);
    res.set("X-Undo-Token", token);
  }

  app.post("/api/undo", authRequired, async (req, res) => {
    const token = req.body?.token;
    const data = await loadData();
    const pending = data.undoEntries || {};
    const entry = typeof token === "string" && Object.hasOwn(pending, token) && pending[token];
    if (!entry || entry.ownerId !== req.user.id || Date.now() >= entry.expires) {
      return res.status(410).json({ message: "Geri qaytarma vaxtı bitib." });
    }

    const conflict = () => res.status(409).json({
      message: "Əlaqəli məlumat dəyişib. Əvvəlcə son dəyişikliyi geri qaytarın.",
    });
    const has = (table, id) => data[table]?.some(row =>
      row.id === id && row.ownerId === entry.ownerId
    );

    // Validate the entire operation before restoring any records.
    for (const { collection, key, before, after } of entry.changes) {
      const current = data[collection]?.find(row => row.id === key);
      if (!isDeepStrictEqual(current, after)) return conflict();
      if (!before && collection === "cars" &&
          ["drivers", "payments", "serviceRecords"].some(table =>
            data[table]?.some(row => row.carId === key))) return conflict();
      if (!before && collection === "drivers" &&
          data.payments.some(row => row.driverId === key)) return conflict();
      if (collection === "drivers" && before?.carId && before.carId !== after?.carId &&
          !has("cars", before.carId) &&
          !entry.changes.some(c => c.collection === "cars" && c.before?.id === before.carId)) {
        return conflict();
      }
      if (collection === "payments" && before && !after &&
          data.payments.some(row => row.driverId === before.driverId && row.date === before.date)) {
        return conflict();
      }
    }

    for (const { collection, key, index, before, after } of entry.changes) {
      const rows = data[collection];
      if (!after) rows.splice(index, 0, before);
      else {
        const position = rows.findIndex(row => row.id === key);
        if (before) rows[position] = before;
        else rows.splice(position, 1);
      }
    }
    delete pending[token];
    if (!Object.keys(pending).length) delete data.undoEntries;
    await saveData(data);
    res.json({ restored: true });
  });

  return saveWithUndo;
};
