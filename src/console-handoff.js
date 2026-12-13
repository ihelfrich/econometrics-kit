// A short-lived, same-origin bridge for opening a Lab project in Console.
// The ZIP remains the portable copy; this record is consumed once.
const DATABASE = "econometrics-kit-handoff";
const STORE = "projects";
const MAX_AGE = 10 * 60 * 1000;

function request(operation) {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result);
    operation.onerror = () => reject(operation.error);
  });
}

async function database() {
  const opening = indexedDB.open(DATABASE, 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
  return request(opening);
}

export async function stageConsoleHandoff(bytes) {
  const token = crypto.randomUUID();
  const db = await database();
  try {
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      const store = transaction.objectStore(STORE);
      const old = store.openCursor();
      old.onsuccess = () => {
        const cursor = old.result;
        if (!cursor) return;
        if (Date.now() - cursor.value.at > MAX_AGE) cursor.delete();
        cursor.continue();
      };
      store.put({ bytes, at: Date.now() }, token);
    });
  } finally {
    db.close();
  }
  return token;
}

export async function takeConsoleHandoff(token) {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null;
  const db = await database();
  try {
    const record = await request(
      db.transaction(STORE, "readonly").objectStore(STORE).get(token),
    );
    if (!record) return null;
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, "readwrite");
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.objectStore(STORE).delete(token);
    });
    return Date.now() - record.at <= MAX_AGE ? record.bytes : null;
  } finally {
    db.close();
  }
}
