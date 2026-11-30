import { createContext, useContext, useState, useEffect } from "react";
import api from "../api/axios";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("nestfind_user");
    if (stored) setUser(JSON.parse(stored));
    setLoading(false);
  }, []);

  const login = async (identifier, password) => {
    const loginName = identifier.trim();
    const credentials = loginName.includes("@") ? { email: loginName } : { username: loginName };
    const { data } = await api.post("/auth/login", { ...credentials, password });
    localStorage.setItem("nestfind_user", JSON.stringify(data));
    setUser(data);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post("/auth/register", payload);
    localStorage.setItem("nestfind_user", JSON.stringify(data));
    setUser(data);
    return data;
  };

  const logout = () => {
    localStorage.removeItem("nestfind_user");
    setUser(null);
  };

  const updateProfile = async (details) => {
    const { data } = await api.patch("/auth/me", details);
    const updated = { ...user, ...data };
    localStorage.setItem("nestfind_user", JSON.stringify(updated));
    setUser(updated);
    return updated;
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
