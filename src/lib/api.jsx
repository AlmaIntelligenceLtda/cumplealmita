import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const PIN_KEY = 'alma.pin';
const GUEST_KEY = 'alma.guest';
const getPin = () => localStorage.getItem(PIN_KEY) || '';

/* ---------- Invitado (se recuerda en este teléfono para poder editar su respuesta) ---------- */
export function getGuest() {
  try {
    return JSON.parse(localStorage.getItem(GUEST_KEY)) || null;
  } catch {
    return null;
  }
}
export const saveGuest = (g) => localStorage.setItem(GUEST_KEY, JSON.stringify(g));
export const clearGuest = () => localStorage.removeItem(GUEST_KEY);

/** Llama a las funciones serverless de /api. */
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'x-admin-pin': getPin(),
      'x-guest-token': getGuest()?.token || '',
    },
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
