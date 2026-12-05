import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../services/api.js";

const AuthContext = createContext(null);

export function getRoleHomePath(role) {
  if (role === "ADMIN") return "/admin";
  if (role === "AGENT") return "/agent";
  return "/customer";
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [organizations, setOrganizations] = useState([]);
  const [currentOrg, setCurrentOrg] = useState(null);
  const [currentMembership, setCurrentMembership] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadOrganizations = useCallback(async () => {
    try {
      const listRes = await api.get("/organizations");
      const orgs = listRes.data.organizations || [];
      setOrganizations(orgs);

      if (orgs.length === 0) {
        setCurrentOrg(null);
        setCurrentMembership(null);
        return { organizations: [], currentOrg: null, currentMembership: null };
      }

      const currentRes = await api.get("/organizations/current");
      setCurrentOrg(currentRes.data.organization);
      setCurrentMembership(currentRes.data.membership);
      return {
        organizations: orgs,
        currentOrg: currentRes.data.organization,
        currentMembership: currentRes.data.membership,
      };
    } catch {
      setOrganizations([]);
      setCurrentOrg(null);
      setCurrentMembership(null);
      return { organizations: [], currentOrg: null, currentMembership: null };
    }
  }, []);

  // Restore session on page load/refresh using the HTTP-only cookie.
  useEffect(() => {
    let ignore = false;

    async function loadSession() {
      try {
        const response = await api.get("/auth/me");
        if (ignore) return;
        setUser(response.data.user);
        await loadOrganizations();
      } catch {
        if (!ignore) {
          setUser(null);
          setOrganizations([]);
          setCurrentOrg(null);
          setCurrentMembership(null);
        }
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    loadSession();
    return () => {
      ignore = true;
    };
  }, [loadOrganizations]);

  async function login(credentials) {
    const response = await api.post("/auth/login", credentials);
    const loggedInUser = response.data.user;
    setUser(loggedInUser);
    const orgState = await loadOrganizations();
    return { user: loggedInUser, role: orgState.currentMembership?.role || loggedInUser.role };
  }

  async function register(details) {
    const response = await api.post("/auth/register", details);
    const registeredUser = response.data.user;
    setUser(registeredUser);
    const orgState = await loadOrganizations();
    return { user: registeredUser, role: orgState.currentMembership?.role || registeredUser.role };
  }

  async function logout() {
    try {
      await api.post("/auth/logout");
    } finally {
      setUser(null);
      setOrganizations([]);
      setCurrentOrg(null);
      setCurrentMembership(null);
    }
  }

  async function createOrganization(data) {
    const response = await api.post("/organizations", data);
    await loadOrganizations();
    return response.data;
  }

  async function switchOrganization(organizationId) {
    const response = await api.post("/organizations/switch", { organizationId });
    setCurrentOrg(response.data.organization);
    setCurrentMembership(response.data.membership);
    await loadOrganizations();
    return response.data;
  }

  async function acceptInvitation(token) {
    const response = await api.post("/organizations/invitations/accept", { token });
    await loadOrganizations();
    return response.data;
  }

  const effectiveRole = currentMembership?.role || user?.role || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        effectiveRole,
        organizations,
        currentOrg,
        currentMembership,
        isLoading,
        login,
        register,
        logout,
        refreshOrganizations: loadOrganizations,
        createOrganization,
        switchOrganization,
        acceptInvitation,
      }}
    >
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
