import { useEffect, useState } from "react";
import client from "../api/client";

export default function MessageSearch({ conversationId }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);

    useEffect(() => {
        const term = query.trim();
        if (term.length < 2) {
            return;
        }

        const timer = setTimeout(() => {
            client.get(`/conversations/${conversationId}/messages/search`, { params: { q: term } })
                .then((res) => setResults(res.data));
        }, 300);

        return () => clearTimeout(timer);
    }, [query, conversationId]);

    const visibleResults = query.trim().length >= 2 ? results : [];

    return (
        <div className="message-search">
            <input
                type="text"
                placeholder="Bu sohbette ara..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoFocus
            />
            {query.trim().length >= 2 && visibleResults.length === 0 && (
                <div className="search-empty">Sonuç bulunamadı</div>
            )}
            {visibleResults.map((m) => (
                <div key={m.id} className="search-hit">
                    <div className="search-hit-meta">
                        {m.senderUsername} · {new Date(m.createdAt).toLocaleString('tr-TR', {
                            day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div>{m.content}</div>
                </div>
            ))}
        </div>
    );
}