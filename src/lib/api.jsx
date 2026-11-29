import { createContext, useCallback, useContext, useEffect, useState } from 'react';

const PIN_KEY = 'alma.pin';
const getPin = () => localStorage.getItem(PIN_KEY) || '';

/** Llama a las funciones serverless de /api. */
export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-admin-pin': getPin() },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

export const photoUrl = (id, download = false) => `/api/photo?id=${encodeURIComponent(id)}${download ? '&download=1' : ''}`;

/** Carga datos de la API y los refresca cada cierto tiempo y al volver a la pestaña. */
export function useApi(path, { refreshMs = 30000 } = {}) {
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
    reload();
    const id = refreshMs ? setInterval(reload, refreshMs) : null;
    const onFocus = () => reload();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, [reload, refreshMs]);

  return { data, setData, error, reload };
}

/* ---------- Modo organizador ---------- */
const AdminCtx = createContext({ isAdmin: false });

export function AdminProvider({ children }) {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (getPin()) api('auth', { method: 'POST' }).then(() => setIsAdmin(true)).catch(() => localStorage.removeItem(PIN_KEY));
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
