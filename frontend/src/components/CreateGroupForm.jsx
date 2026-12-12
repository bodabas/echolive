import { useEffect, useState } from 'react';
import client from '../api/client';

export default function CreateGroupForm({ onCreated, onCancel }) {
    const [name, setName] = useState('');
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [selected, setSelected] = useState([]); // [{ id, username }]
    const [error, setError] = useState('');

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

    function addUser(u) {
        if (!selected.some((s) => s.id === u.id)) {
            setSelected([...selected, u]);
        }
        setQuery('');
        setResults([]);
    }

    function removeUser(id) {
        setSelected(selected.filter((s) => s.id !== id));
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        try {
            const res = await client.post('/conversations/group', {
                name,
                userIds: selected.map((s) => s.id),
            });
            onCreated(res.data.id);
        } catch (err) {
            const data = err.response?.data;
            setError(typeof data === 'string' ? data : 'Grup oluşturulamadı.');
        }
    }

    return (
        <form className="group-form" onSubmit={handleSubmit}>
            <input
                type="text"
                placeholder="Grup adı"
                value={name}
                maxLength={100}
                onChange={(e) => setName(e.target.value)}
            />
            <input
                type="text"
                placeholder="Üye ara..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
            />
            {visibleResults.map((u) => (
                <div key={u.id} className="search-result" onClick={() => addUser(u)}>
                    {u.username}
                </div>
            ))}

            <div className="chips">
                {selected.map((u) => (
                    <span key={u.id} className="chip">
                        {u.username}
                        <button type="button" onClick={() => removeUser(u.id)}>×</button>
                    </span>
                ))}
            </div>

            {error && <div className="form-error">{error}</div>}

            <div className="group-form-actions">
                <button type="button" onClick={onCancel}>İptal</button>
                <button type="submit" disabled={!name.trim() || selected.length === 0}>
                    Oluştur
                </button>
            </div>
        </form>
    );
}