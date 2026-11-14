import { useAuth } from '../context/AuthContext';

export default function ChatPage(){
    const {user, logout}=useAuth();

    return(
        <div>
            <p>Hoş geldin, {user.username}</p>
            <button onClick={logout}>Çıkış</button>
        </div>
    );
    
}