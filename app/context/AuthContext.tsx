"use client";

import {
  createContext,
  useState,
  useEffect,
  useContext,
  ReactNode,
} from "react";

import {
  getUserRole,
  getAdminMenuAccess,
  getSessionUser,
  onAuthChange,
  signOut,
  type AdminMenuAccess,
} from "./authService";

type RoleType = "admin" | "user" | null;

type AuthContextType = {
  user: any;
  role: RoleType;
  adminMenuAccess: AdminMenuAccess;
  loading: boolean;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextType>({
  user: null,
  role: null,
  adminMenuAccess: {},
  loading: true,
  logout: async () => {},
  refreshAuth: async () => {},
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<any>(null);
  const [role, setRole] = useState<RoleType>(null);
  const [adminMenuAccess, setAdminMenuAccess] = useState<AdminMenuAccess>({});
  const [loading, setLoading] = useState(true);

  const hydrate = async (sessionUser: any) => {
    console.log("[AuthContext] hydrate called, sessionUser:", sessionUser?.id ?? null);
    try {
      if (sessionUser) {
        console.log("[AuthContext] fetching user role and admin menu access...");
        const [r, access] = await Promise.all([
          getUserRole(sessionUser.id),
          getAdminMenuAccess(sessionUser.id),
        ]);
        console.log("[AuthContext] got role:", r, "access:", access);
        setUser(sessionUser);
        setRole(r);
        setAdminMenuAccess(access);
      } else {
        console.log("[AuthContext] no sessionUser, clearing auth");
        setUser(null);
        setRole(null);
        setAdminMenuAccess({});
      }
    } catch (error) {
      console.error("[AuthContext] hydrate failed:", error);
      setUser(null);
      setRole(null);
      setAdminMenuAccess({});
    } finally {
      console.log("[AuthContext] hydrate done, loading=false");
      setLoading(false);
    }
  };

  const refreshAuth = async () => {
    setLoading(true);
    const sessionUser = await getSessionUser();
    await hydrate(sessionUser);
  };

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      console.log("[AuthContext] init started");
      const sessionUser = await getSessionUser();
      console.log("[AuthContext] init got sessionUser:", sessionUser?.id ?? null);
      if (!mounted) return;
      await hydrate(sessionUser);
    };

    init();

    const unsubscribe = onAuthChange(async (sessionUser) => {
      console.log("[AuthContext] onAuthChange:", sessionUser?.id ?? null);
      if (!mounted) return;
      await hydrate(sessionUser);
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const logout = async () => {
    await signOut();
    setUser(null);
    setRole(null);
    setAdminMenuAccess({});
    setLoading(false);
    window.location.href = "/home";
  };

  return (
    <AuthContext.Provider
      value={{ user, role, adminMenuAccess, loading, logout, refreshAuth }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);