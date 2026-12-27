let connection;

function database() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('boostbay', 2);
    request.onupgradeneeded = (event) => {
      if (event.oldVersion === 0) request.result.createObjectStore('profiles', { keyPath: 'id' });
      if (event.oldVersion < 2) request.result.createObjectStore('replay-files');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}

async function transaction(mode, action, store = 'profiles') {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    const request = action(tx.objectStore(store));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error || new Error('The profile could not be saved.'));
    tx.onerror = () => reject(tx.error);
  });
}

export const loadProfiles = () => transaction('readonly', (store) => store.getAll());
export const saveProfile = (profile) => transaction('readwrite', (store) => store.put(profile));
export const deleteProfile = (id) => transaction('readwrite', (store) => store.delete(id));
export const saveReplayFile = (id, file) => transaction('readwrite', (store) => store.put(file, id), 'replay-files');
export const loadReplayFile = (id) => transaction('readonly', (store) => store.get(id), 'replay-files');
export const deleteReplayFile = (id) => transaction('readwrite', (store) => store.delete(id), 'replay-files');
