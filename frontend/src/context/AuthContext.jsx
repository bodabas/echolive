import { createContext, useContext, useState, useEffect } from "react";
import client from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("user");
    return saved ? JSON.parse(saved) : null;
  });

  useEffect(() => {
    function handleStorage(e) {
      // Başka bir sekmede giriş/çıkış yapıldıysa bu sekmeyi yenile
      if (e.key === "token" || e.key === null) {
        window.location.reload();
      }
    }
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  function saveSession(data) {
    localStorage.setItem("token", data.token);
    const u = {
      id: data.userId,
      username: data.username,
      role: data.role,
      profileImage: data.profileImage,
    };
    localStorage.setItem("user", JSON.stringify(u));
    setUser(u);
  }

  async function login(email, password) {
    const res = await client.post("/auth/login", { email, password });
    saveSession(res.data);
  }

  async function register(username, email, password) {
    const res = await client.post("/auth/register", {
      username,
      email,
      password,
    });
    saveSession(res.data);
  }

  function updateUser(changes) {
    const u = { ...user, ...changes };
    localStorage.setItem("user", JSON.stringify(u));
    setUser(u);
  }

  function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
