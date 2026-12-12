import { useCallback, useEffect, useState } from 'react';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function GroupMembers({ conversationId, connection }) {
    const { user } = useAuth();
    const [members, setMembers] = useState([]);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [error, setError] = useState('');

    const loadMembers = useCallback(() => {
        client.get(`/conversations/${conversationId}/members`)
            .then((res) => setMembers(res.data));
    }, [conversationId]);

    useEffect(() => {
        loadMembers();
    }, [loadMembers]);

    // Başka biri üye ekler/çıkarırsa listeyi yenile
    useEffect(() => {
        if (!connection) return;

        function handleChanged(convId) {
            if (convId === conversationId) loadMembers();
        }

        connection.on('MembersChanged', handleChanged);
        return () => connection.off('MembersChanged', handleChanged);
    }, [connection, conversationId, loadMembers]);

    useEffect(() => {
        const term = query.trim();
        if (term.length < 2) return;

        const timer = setTimeout(() => {
            client.get('/users', { params: { search: term } })
                .then((res) => setResults(res.data));
        }, 300);

        

        return () => clearTimeout(timer);
    }, [query]);

    const visibleResults=query.trim().length>=2?results:[];

    const amAdmin = members.some((m) => m.id === user.id && m.isAdmin);

    async function run(action) {
        setError('');
        try {
            await action();
        } catch (err) {
            const data = err.response?.data;
            setError(typeof data === 'string' ? data : 'İşlem başarısız.');
        }
    }

    function addMember(u) {
        setQuery('');
        setResults([]);
        run(() => client.post(`/conversations/${conversationId}/members`, { userId: u.id }));
    }

    function removeMember(id) {
        if (!window.confirm('Bu üyeyi gruptan çıkarmak istiyor musun?')) return;
        run(() => client.delete(`/conversations/${conversationId}/members/${id}`));
    }

    function leave() {
        if (!window.confirm('Gruptan ayrılmak istiyor musun?')) return;
        run(() => client.delete(`/conversations/${conversationId}/members/${user.id}`));
    }

    return (
        <div className="group-members">
            {members.map((m) => (
                <div key={m.id} className="member-row">
                    <span>
                        {m.username}
                        {m.id === user.id && ' (sen)'}
                        {m.isAdmin && <em> · yönetici</em>}
                    </span>
                    {amAdmin && m.id !== user.id && (
                        <button onClick={() => removeMember(m.id)}>Çıkar</button>
                    )}
                </div>
            ))}

            {amAdmin && (
                <>
                    <input
                        type="text"
                        placeholder="Üye ekle..."
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                    {visibleResults
                        .filter((u) => !members.some((m) => m.id === u.id))
                        .map((u) => (
                            <div key={u.id} className="search-result" onClick={() => addMember(u)}>
                                {u.username}
                            </div>
                        ))}
                </>
            )}

            {error && <div className="form-error">{error}</div>}

            <button className="leave-button" onClick={leave}>Gruptan ayrıl</button>
        </div>
    );
}