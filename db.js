// Guarda todo el estado como un solo registro en IndexedDB.
const DB = {
  vacio: () => ({ perfil: {}, pesos: [], entrenos: [] }),

  abrir() {
    return new Promise((ok, error) => {
      const req = indexedDB.open('mifit', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('datos');
      req.onsuccess = () => ok(req.result);
      req.onerror = () => error(req.error);
    });
  },

  async leer() {
    const db = await this.abrir();
    return new Promise((ok, error) => {
      const req = db.transaction('datos').objectStore('datos').get('estado');
      req.onsuccess = () => ok(req.result || this.vacio());
      req.onerror = () => error(req.error);
    });
  },

  async guardar(estado) {
    const db = await this.abrir();
    return new Promise((ok, error) => {
      const tx = db.transaction('datos', 'readwrite');
      tx.objectStore('datos').put(estado, 'estado');
      tx.oncomplete = () => ok();
      tx.onerror = () => error(tx.error);
    });
  }
};
