import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import client from "../api/client";
import Avatar from "../components/Avatar";

function formatDate(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatCard({ label, value }) {
  return (
    <div className="stat-card">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export default function AdminPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    client.get("/admin/stats").then((res) => setStats(res.data));
  }, [version]);

  useEffect(() => {
    const timer = setTimeout(() => {
      client
        .get("/admin/users", { params: { search: search.trim() } })
        .then((res) => setUsers(res.data));
    }, 300);
    return () => clearTimeout(timer);
  }, [search, version]);

  function reload() {
    setVersion((v) => v + 1);
  }

  function showError(err) {
    alert(
      typeof err.response?.data === "string"
        ? err.response.data
        : "İşlem yapılamadı.",
    );
  }

  async function toggleActive(u) {
    const question = u.isActive
      ? `${u.username} hesabı devre dışı bırakılsın mı?`
      : `${u.username} hesabı yeniden etkinleştirilsin mi?`;
    if (!window.confirm(question)) return;

    try {
      await client.put(`/admin/users/${u.id}/status`, {
        isActive: !u.isActive,
      });
      reload();
    } catch (err) {
      showError(err);
    }
  }

  async function toggleRole(u) {
    const newRole = u.role === "Admin" ? "User" : "Admin";
    if (
      !window.confirm(
        `${u.username} kullanıcısının rolü ${newRole} yapılsın mı?`,
      )
    )
      return;

    try {
      await client.put(`/admin/users/${u.id}/role`, { role: newRole });
      reload();
    } catch (err) {
      showError(err);
    }
  }

  return (
    <div className="admin-page">
      <div className="admin-header">
        <h2>Yönetim Paneli</h2>
        <Link to="/">← Sohbetlere dön</Link>
      </div>

      {stats && (
        <div className="stat-grid">
          <StatCard label="Toplam kullanıcı" value={stats.totalUsers} />
          <StatCard label="Aktif hesap" value={stats.activeUsers} />
          <StatCard label="Şu an çevrimiçi" value={stats.onlineUsers} />
          <StatCard label="Sohbet" value={stats.conversations} />
          <StatCard label="Mesaj" value={stats.messages} />
          <StatCard label="Bugünkü mesaj" value={stats.messagesToday} />
        </div>
      )}

      <input
        type="text"
        placeholder="Kullanıcı adı veya e-posta ara..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <table className="admin-table">
        <thead>
          <tr>
            <th></th>
            <th>Kullanıcı</th>
            <th>E-posta</th>
            <th>Rol</th>
            <th>Durum</th>
            <th>Kayıt</th>
            <th>Son görülme</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className={u.isActive ? "" : "inactive"}>
              <td>
                <Avatar
                  userId={u.id}
                  username={u.username}
                  profileImage={u.profileImage}
                  size={28}
                />
              </td>
              <td>
                {u.username}
                {u.isOnline && <span className="online-dot" />}
              </td>
              <td>{u.email}</td>
              <td>{u.role}</td>
              <td>{u.isActive ? "Aktif" : "Devre dışı"}</td>
              <td>{formatDate(u.createdAt)}</td>
              <td>{u.isOnline ? "çevrimiçi" : formatDate(u.lastSeen)}</td>
              <td className="admin-actions">
                {u.id !== user.id && (
                  <>
                    <button type="button" onClick={() => toggleActive(u)}>
                      {u.isActive ? "Devre dışı bırak" : "Etkinleştir"}
                    </button>
                    <button type="button" onClick={() => toggleRole(u)}>
                      {u.role === "Admin" ? "Yetkiyi al" : "Yönetici yap"}
                    </button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
