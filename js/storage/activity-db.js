const DB_NAME = "xpaper-activity";
const DB_VERSION = 1;
const STORE_NAME = "events";
const MAX_EVENTS = 1200;

let dbPromise = null;
const memoryFallback = [];

function hasIndexedDB() {
  return typeof indexedDB !== "undefined" && indexedDB !== null;
}

function openDB() {
  if (!hasIndexedDB()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id", autoIncrement: true });
          store.createIndex("ts", "ts", { unique: false });
          store.createIndex("type", "type", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function logActivity(event = {}, enabled = false) {
  if (!enabled) return false;
  const record = {
    ts: Date.now(),
    type: String(event.type || "unknown"),
    paperId: event.paperId ? String(event.paperId) : "",
    topics: Array.isArray(event.topics) ? event.topics.slice(0, 6).map(String) : [],
    author: event.author ? String(event.author) : "",
    dwellMs: Number.isFinite(event.dwellMs) ? Math.max(0, Math.round(event.dwellMs)) : 0
  };

  const db = await openDB();
  if (!db) {
    memoryFallback.push({ id: memoryFallback.length + 1, ...record });
    if (memoryFallback.length > MAX_EVENTS) memoryFallback.shift();
    return true;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.add(record);

      // Periodic prune to keep storage tidy
      const countReq = store.count();
      countReq.onsuccess = () => {
        if (countReq.result > MAX_EVENTS) {
          const removeCount = countReq.result - MAX_EVENTS;
          const cursorReq = store.openCursor();
          let removed = 0;
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (cursor && removed < removeCount) {
              cursor.delete();
              removed++;
              cursor.continue();
            }
          };
        }
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getRecentEvents(limit = 500) {
  const db = await openDB();
  if (!db) {
    return memoryFallback.slice(-limit).reverse();
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const out = [];
      const req = store.openCursor(null, "prev");
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor && out.length < limit) {
          out.push(cursor.value);
          cursor.continue();
        } else {
          resolve(out);
        }
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function getActivityStats() {
  const events = await getRecentEvents(MAX_EVENTS);
  const byType = {};
  for (const ev of events) {
    byType[ev.type] = (byType[ev.type] || 0) + 1;
  }
  return { total: events.length, byType };
}

export async function clearActivityDB() {
  memoryFallback.length = 0;
  const db = await openDB();
  if (!db) return true;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function exportActivitySummary() {
  const events = await getRecentEvents(500);
  const topicCounts = {};
  for (const ev of events) {
    if (ev.type === "impression") continue;
    for (const t of ev.topics || []) {
      topicCounts[t] = (topicCounts[t] || 0) + 1;
    }
  }
  return {
    totalEvents: events.length,
    topicCounts
  };
}
