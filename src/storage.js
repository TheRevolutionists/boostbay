let connection;

function database() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('boostbay', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('profiles', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}

async function transaction(mode, action) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('profiles', mode);
    const request = action(tx.objectStore('profiles'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error || new Error('The profile could not be saved.'));
    tx.onerror = () => reject(tx.error);
  });
}

export const loadProfiles = () => transaction('readonly', (store) => store.getAll());
export const saveProfile = (profile) => transaction('readwrite', (store) => store.put(profile));
export const deleteProfile = (id) => transaction('readwrite', (store) => store.delete(id));
