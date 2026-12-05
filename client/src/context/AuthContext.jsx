import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api.js";

const AuthContext = createContext(null);

export function getRoleHomePath(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "AGENT") return "/agent";
  return "/customer";
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore session on page load/refresh using the HTTP-only cookie.
  useEffect(() => {
    let ignore = false;

    async function loadCurrentUser() {
      try {
        const response = await api.get("/auth/me");
        if (!ignore) setUser(response.data.user);
      } catch {
        if (!ignore) setUser(null);
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    loadCurrentUser();
    return () => {
      ignore = true;
    };
  }, []);

  async function login(credentials) {
    const response = await api.post("/auth/login", credentials);
    setUser(response.data.user);
    return response.data.user;
  }

  async function register(details) {
    const response = await api.post("/auth/register", details);
    setUser(response.data.user);
    return response.data.user;
  }

  async function logout() {
    try {
      await api.post("/auth/logout");
    } finally {
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return context;
}
