/* on&it Suppliers — data layer.
 * Without Supabase keys in config.js: saves on this device (IndexedDB).
 * With Supabase keys: saves to your Supabase project and syncs across devices.
 */
(function () {
  const cfg = window.ONANDIT_CONFIG || {};
  const useSb = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);
  const listeners = new Set(), authListeners = new Set();
  let cache = { suppliers: [], items: [] };
  let signedIn = false, user = null;

  const emit = () => listeners.forEach(f => f({ suppliers: cache.suppliers, items: cache.items }));
  const emitAuth = () => authListeners.forEach(f => f(signedIn));
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).replace(/-/g, "").slice(0, 20);
  const strip = o => { const { id, ...rest } = o; return rest; };
  function putCache(col, id, data) {
    const arr = cache[col].filter(x => x.id !== id);
    arr.push({ id, ...data }); cache[col] = arr; emit();
  }
  function dropCache(col, id) { cache[col] = cache[col].filter(x => x.id !== id); emit(); }

  /* ---------------- Local mode (IndexedDB) ---------------- */
  let dbp = null; const photoUrls = {};
  function openDb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open("onandit-suppliers", 1);
      r.onupgradeneeded = () => { const d = r.result; ["suppliers", "items", "photos"].forEach(n => d.createObjectStore(n)); };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  const entries = store => dbp.then(d => new Promise((res, rej) => {
    const out = []; const r = d.transaction(store).objectStore(store).openCursor();
    r.onsuccess = () => { const c = r.result; if (c) { out.push({ id: c.key, value: c.value }); c.continue(); } else res(out); };
    r.onerror = () => rej(r.error);
  }));
  const putVal = (store, key, val) => dbp.then(d => new Promise((res, rej) => {
    const t = d.transaction(store, "readwrite"); t.objectStore(store).put(val, key);
    t.oncomplete = () => res(); t.onerror = () => rej(t.error);
  }));
  const delVal = (store, key) => dbp.then(d => new Promise((res, rej) => {
    const t = d.transaction(store, "readwrite"); t.objectStore(store).delete(key);
    t.oncomplete = () => res(); t.onerror = () => rej(t.error);
  }));

  const local = {
    async init() {
      dbp = openDb(); await dbp;
      try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
      signedIn = true;
    },
    async refresh() {
      const [s, i, p] = await Promise.all([entries("suppliers"), entries("items"), entries("photos")]);
      for (const { id, value } of p) if (!photoUrls[id]) photoUrls[id] = URL.createObjectURL(value);
      cache = { suppliers: s.map(x => ({ id: x.id, ...x.value })), items: i.map(x => ({ id: x.id, ...x.value })) };
      emit();
    },
    async write(col, id, data) { await putVal(col, id, data); },
    async remove(col, id) { await delVal(col, id); },
    async uploadPhoto(file) {
      const id = newId(); await putVal("photos", id, file);
      photoUrls[id] = URL.createObjectURL(file); return { id };
    },
    photoUrl: id => photoUrls[id] || "",
    async listPhotos() { return Object.keys(photoUrls); }
  };

  /* ---------------- Supabase mode ---------------- */
  let sb = null;
  const supa = {
    async init() {
      sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
      const { data } = await sb.auth.getSession();
      user = data.session ? data.session.user : null; signedIn = !!user;
      sb.auth.onAuthStateChange((_e, session) => {
        const was = signedIn; user = session ? session.user : null; signedIn = !!user;
        if (was !== signedIn) { if (!signedIn) { cache = { suppliers: [], items: [] }; } emitAuth(); }
      });
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && signedIn) api.refresh().catch(() => {}); });
    },
    async refresh() {
      const [s, i] = await Promise.all([sb.from("suppliers").select("id,data"), sb.from("items").select("id,data")]);
      if (s.error) throw s.error; if (i.error) throw i.error;
      cache = { suppliers: s.data.map(r => ({ id: r.id, ...r.data })), items: i.data.map(r => ({ id: r.id, ...r.data })) };
      emit();
    },
    async write(col, id, data) {
      const { error } = await sb.from(col).upsert({ id, data, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    async remove(col, id) { const { error } = await sb.from(col).delete().eq("id", id); if (error) throw error; },
    async uploadPhoto(file) {
      const ext = ((file.type || "image/jpeg").split("/")[1] || "jpg").replace(/[^a-z0-9]/gi, "").slice(0, 5);
      const path = `${user.id}/${newId()}.${ext}`;
      const { error } = await sb.storage.from("photos").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
      if (error) throw error; return { id: path };
    },
    photoUrl: id => sb.storage.from("photos").getPublicUrl(id).data.publicUrl,
    async listPhotos() {
      const { data, error } = await sb.storage.from("photos").list(user.id, { limit: 1000 });
      if (error) throw error; return data.map(f => `${user.id}/${f.name}`);
    },
    async signIn(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; },
    async signUp(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password }); if (error) throw error;
      return { needsConfirm: !data.session };
    },
    async signOut() { await sb.auth.signOut(); }
  };

  const impl = useSb ? supa : local;

  /* ---------------- Public API used by index.html ---------------- */
  const api = window.Store = {
    mode: useSb ? "supabase" : "local",
    get user() { return user; },
    async init() { await impl.init(); },
    refresh: () => impl.refresh(),
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    onAuth(fn) { authListeners.add(fn); fn(signedIn); return () => authListeners.delete(fn); },
    async set(col, id, data) {
      const prev = cache[col].find(x => x.id === id);
      putCache(col, id, data);
      try { await impl.write(col, id, data); } catch (e) { prev ? putCache(col, id, strip(prev)) : dropCache(col, id); throw e; }
    },
    async update(col, id, patch) {
      const prev = cache[col].find(x => x.id === id);
      return api.set(col, id, { ...(prev ? strip(prev) : {}), ...patch });
    },
    async add(col, data) { const id = newId(); await api.set(col, id, data); return { id }; },
    async remove(col, id) {
      const prev = cache[col].find(x => x.id === id);
      dropCache(col, id);
      try { await impl.remove(col, id); } catch (e) { if (prev) putCache(col, id, strip(prev)); throw e; }
    },
    uploadPhoto: f => impl.uploadPhoto(f),
    photoUrl: id => impl.photoUrl(id),
    listPhotos: () => impl.listPhotos(),
    signIn: (e, p) => supa.signIn(e, p),
    signUp: (e, p) => supa.signUp(e, p),
    signOut: () => supa.signOut()
  };
})();
