import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import client from '../api/client';
import Avatar from '../components/Avatar';

export default function ProfilePage() {
    const { user, updateUser } = useAuth();
    const [profile, setProfile] = useState(null);
    const fileInput = useRef(null);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [newPassword2, setNewPassword2] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        client.get('/users/me').then((res) => setProfile(res.data));
    }, []);

    async function handleAvatarChange(e) {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;

        const form = new FormData();
        form.append('file', file);

        try {
            const res = await client.post('/users/me/avatar', form);
            updateUser({ profileImage: res.data.profileImage });
        } catch (err) {
            alert(typeof err.response?.data === 'string' ? err.response.data : 'Fotoğraf yüklenemedi.');
        }
    }

    async function handlePasswordSubmit(e) {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (newPassword !== newPassword2) {
            setError('Yeni şifreler aynı değil.');
            return;
        }

        try {
            await client.put('/users/me/password', { currentPassword, newPassword });
            setSuccess('Şifren değiştirildi.');
            setCurrentPassword('');
            setNewPassword('');
            setNewPassword2('');
        } catch (err) {
            const data = err.response?.data;
            setError(typeof data === 'string' ? data : 'Yeni şifre en az 8 karakter olmalı.');
        }
    }

    return (
        <div className="profile-page">
            <Link to="/">← Sohbetlere dön</Link>

            <div className="profile-card">
                <Avatar userId={user.id} username={user.username} profileImage={user.profileImage} size={96} />
                <input type="file" ref={fileInput} hidden accept=".jpg,.jpeg,.png,.webp" onChange={handleAvatarChange} />
                <button type="button" onClick={() => fileInput.current.click()}>Fotoğrafı değiştir</button>
                <strong>{user.username}</strong>
                {profile && (
                    <>
                        <div>{profile.email}</div>
                        <div className="profile-meta">
                            Katılma tarihi: {new Date(profile.createdAt).toLocaleDateString('tr-TR')}
                        </div>
                    </>
                )}
            </div>

            <form className="profile-card profile-form" onSubmit={handlePasswordSubmit}>
                <h3>Şifre değiştir</h3>
                <input type="password" placeholder="Mevcut şifre" value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)} required />
                <input type="password" placeholder="Yeni şifre (en az 8 karakter)" value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)} required />
                <input type="password" placeholder="Yeni şifre (tekrar)" value={newPassword2}
                    onChange={(e) => setNewPassword2(e.target.value)} required />
                {error && <div className="profile-error">{error}</div>}
                {success && <div className="profile-success">{success}</div>}
                <button type="submit">Kaydet</button>
            </form>
        </div>
    );
}