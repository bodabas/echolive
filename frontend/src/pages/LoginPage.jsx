import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { Link, Navigate } from 'react-router-dom';

export default function LoginPage(){
    const {user, login}=useAuth();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');


    async function handleSubmit(e){
        e.preventDefault();
        setError('');
        try{
            await login(email,password);
        }catch(err){
            const data=err.response?.data;
            setError(typeof data === 'string' ? data : 'Giriş yapılamadı');
        }
    }

    if(user){
        return <Navigate to="/" replace />;
    }

    return(
        <form onSubmit={handleSubmit} className="auth-form">
            <div className="auth-brand">EchoLive</div>
            <h1>Giriş Yap</h1>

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
                required
            />

            {error && <p style={{ color: 'red' }}>{error}</p>}

            <button type="submit">Giriş Yap</button>
            <p>Hesabın yok mu? <Link to="/register">Kayıt ol</Link></p>
        </form>
    );
}