import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Link, Navigate} from 'react-router-dom';

export default function RegisterPage(){
    const {user,register}=useAuth();

    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    async function handleSubmit(e){
        e.preventDefault();
        setError('');
        try{
            await register(username,email,password);
        }catch(err){
            const data=err.response?.data;
            setError(typeof data === 'string' ? data : 'Kayıt yapılamadı');
        }
    }

    if (user) {
        return <Navigate to="/" replace />;
    }

    return(
        <form onSubmit={handleSubmit} className="auth-form">
            <div className="auth-brand">EchoLive</div>
            <h1>Kayıt Ol</h1>

            <input
                type="text"
                placeholder="Kullanıcı Adı"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                minLength={3}
                maxLength={50}
                required
            />
            <input
                type="email"
                placeholder="E-posta"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
            />
            <input
                type="password"
                placeholder="Şifre"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
            />

            {error && <p style={{ color: 'red' }}>{error}</p>}

            <button type="submit">Kayıt Ol</button>
            <p>Zaten hesabın var mı? <Link to="/login">Giriş Yap</Link></p>
        </form>
    );
}