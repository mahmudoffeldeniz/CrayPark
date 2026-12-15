const test = require("node:test");
const assert = require("node:assert/strict");
const registerUndo = require("./undo");

function fixture() {
  let data = {
    cars: [{ id: "c", ownerId: "u", expenses: "[{\"amount\":25}]", imageUrl: "/uploads/car.jpg" }],
    drivers: [{ id: "d", ownerId: "u", carId: "c" }],
    payments: [], serviceRecords: [],
  };
  let restore;
  const loadData = () => structuredClone(data);
  const commit = registerUndo({
    post(path, auth, handler) { restore = handler; },
  }, { loadData, saveData: next => { data = structuredClone(next); } });

  async function change(table, id, edit) {
    const next = loadData();
    edit(next);
    let token;
    await commit({ user: { id: "u" } }, { set(name, value) { token = value; } }, next, table, id);
    return token;
  }

  async function undo(token, id = "u") {
    let status = 200;
    await restore({ body: { token }, user: { id } }, {
      status(code) { status = code; return this; },
      json() {},
    });
    return status;
  }
  return { change, loadData, undo };
}

test("vehicle deletion restores the original ledger, photo and driver together", async () => {
  const { change, loadData, undo } = fixture();
  const original = loadData();
  const token = await change("cars", "c", db => {
    db.cars.pop();
    db.drivers[0].carId = null;
  });
  assert.equal(await undo(token, "other"), 410);
  assert.equal(await undo(token), 200);
  assert.deepEqual(loadData(), original);
  assert.equal(await undo(token), 410);
});

test("rejects stale edits and preserves unrelated changes", async () => {
  const { change, loadData, undo } = fixture();
  const first = await change("cars", "c", db => { db.cars[0].title = "A"; });
  const last = await change("cars", "c", db => { db.cars[0].title = "B"; });
  await change("drivers", "d", db => { db.drivers[0].firstName = "Test"; });
  assert.equal(await undo(first), 409);
  assert.equal(await undo(last), 200);
  assert.equal(await undo(first), 200);
  assert.equal(loadData().drivers[0].firstName, "Test");
});

test("undoing creation cannot orphan a newly assigned driver", async () => {
  const { change, undo } = fixture();
  const car = await change("cars", "new", db => db.cars.unshift({ ownerId: "u", id: "new" }));
  const assignment = await change("drivers", "d", db => { db.drivers[0].carId = "new"; });
  assert.equal(await undo(car), 409);
  assert.equal(await undo(assignment), 200);
  assert.equal(await undo(car), 200);
});

test("a replacement payment blocks restoration for the same driver and day", async () => {
  const { change, undo } = fixture();
  const row = { ownerId: "u", driverId: "d", date: "2026-12-14" };
  await change("payments", "p", db => db.payments.push({ ...row, id: "p" }));
  const token = await change("payments", "p", db => db.payments.pop());
  await change("payments", "q", db => db.payments.push({ ...row, id: "q" }));
  assert.equal(await undo(token), 409);
});

test("undo expires even before timer cleanup runs", async t => {
  const { change, undo } = fixture();
  const token = await change("serviceRecords", "s", db => db.serviceRecords.push({ id: "s", ownerId: "u" }));
  const later = Date.now() + 17000;
  t.mock.method(Date, "now", () => later);
  assert.equal(await undo(token), 410);
});
