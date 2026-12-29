// 바꾼 알람 소리를 알람마다 이 브라우저(IndexedDB)에 보관합니다.
const STORE = "sounds";

const settled = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function run(mode, action) {
  const opening = indexedDB.open("everyday", 1);
  opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
  const db = await settled(opening);
  try {
    const transaction = db.transaction(STORE, mode);
    const finished = new Promise((resolve, reject) => {
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
    });
    const [result] = await Promise.all([settled(action(transaction.objectStore(STORE))), finished]);
    return result;
  } finally {
    db.close();
  }
}

// [key, 파일] 목록
export async function loadSounds() {
  const keys = await run("readonly", (store) => store.getAllKeys());
  return Promise.all(keys.map(async (key) => [key, await run("readonly", (store) => store.get(key))]));
}
export const saveSound = (key, file) => run("readwrite", (store) => store.put(file, key));
export const removeSound = (key) => run("readwrite", (store) => store.delete(key));
