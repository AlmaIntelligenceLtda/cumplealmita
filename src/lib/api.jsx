import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const PIN_KEY = 'alma.pin';
const CODE_KEY = 'alma.code';
const getPin = () => localStorage.getItem(PIN_KEY) || '';

/** Código de invitación del link /i/<code> (se recuerda en este teléfono). */
export function readInviteCode() {
  const m = window.location.pathname.match(/^\/i\/([\w-]{4,32})\/?$/);
  if (m) {
    localStorage.setItem(CODE_KEY, m[1]);
    return m[1];
  }
  return localStorage.getItem(CODE_KEY) || '';
}
export const forgetInviteCode = () => localStorage.removeItem(CODE_KEY);

/** Llama a las funciones serverless de /api. */
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-admin-pin': getPin() },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const photoUrl = (id) => `/api/photo?id=${encodeURIComponent(id)}`;

/** Descarga un archivo privado (p. ej. boletas) con el PIN y devuelve una URL local (blob:). */
export async function privateFileUrl(id) {
  const res = await fetch(photoUrl(id), { headers: { 'x-admin-pin': getPin() } });
  if (!res.ok) throw new Error(`Error ${res.status}`);
  return URL.createObjectURL(await res.blob());
}

/** Pide a todas las secciones que recarguen sus datos (p. ej. tras cambios del organizador). */
export const refreshAll = () => window.dispatchEvent(new Event('alma-refresh'));

/** Carga datos de la API y los refresca periódicamente, al volver a la pestaña y con refreshAll(). */
export function useApi(path, { refreshMs = 30000, enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  const reload = useCallback(
    () =>
      api(path)
        .then((d) => {
          setData(d);
          setError(null);
        })
        .catch((e) => setError(e.message)),
    [path]
  );

  useEffect(() => {
    if (!enabled) return;
    reload();
    const id = refreshMs ? setInterval(reload, refreshMs) : null;
    window.addEventListener('focus', reload);
    window.addEventListener('alma-refresh', reload);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', reload);
      window.removeEventListener('alma-refresh', reload);
    };
  }, [reload, refreshMs, enabled]);

  return { data, setData, error, reload };
}

/* ---------- Modo organizador ---------- */
const AdminCtx = createContext({ isAdmin: false });

export function AdminProvider({ children }) {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (getPin()) {
      api('auth', { method: 'POST' })
        .then(() => setIsAdmin(true))
        .catch(() => localStorage.removeItem(PIN_KEY));
    }
  }, []);

  const login = async (pin) => {
    localStorage.setItem(PIN_KEY, pin);
    try {
      await api('auth', { method: 'POST' });
      setIsAdmin(true);
    } catch (e) {
      localStorage.removeItem(PIN_KEY);
      throw e;
    }
  };
  const logout = () => {
    localStorage.removeItem(PIN_KEY);
    setIsAdmin(false);
  };

  return <AdminCtx.Provider value={{ isAdmin, login, logout }}>{children}</AdminCtx.Provider>;
}

export const useAdmin = () => useContext(AdminCtx);
