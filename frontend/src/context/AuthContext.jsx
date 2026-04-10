import { createContext, useContext, useState, useEffect } from 'react';
import { loginApi, logoutApi, getMe } from '../services/api';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('gkat_access');
    if (token) {
      getMe()
        .then(data => setUser(data.user || data))
        .catch(() => {
          localStorage.removeItem('gkat_access');
          localStorage.removeItem('gkat_refresh');
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const login = async (username, password) => {
    const data = await loginApi(username, password);
    /* Backend retourne { user: {...}, access, refresh }  */
    setUser(data.user || data);
    return data;
  };

  const logout = async () => {
    await logoutApi();
    setUser(null);
  };

  return (
    <AuthCtx.Provider value={{ user, setUser, login, logout, loading }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
