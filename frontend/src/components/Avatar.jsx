import { useEffect, useState } from "react";
import client from "../api/client";

const cache = new Map();

function loadAvatar(url) {
    if (!cache.has(url)) {
        const promise = client.get(url, { responseType: 'blob' })
            .then((res) => URL.createObjectURL(res.data))
            .catch(() => {
                cache.delete(url);
                return null;
            });
        cache.set(url, promise);
    }
    return cache.get(url);
}

export default function Avatar({ userId, username, profileImage, size = 36 }) {
    const [src, setSrc] = useState(null);
    const url = profileImage ? `/users/${userId}/avatar?v=${profileImage}` : null;

    useEffect(() => {
        if (!url) return;
        let ignore = false;
        loadAvatar(url).then((s) => {
            if (!ignore) setSrc(s);
        });
        return () => {
            ignore = true;
        };
    }, [url]);

    const style = { width: size, height: size };

    if (url && src) {
        return <img className="avatar" style={style} src={src} alt={username} />;
    }

    return (
        <div className="avatar avatar-letter" style={{ ...style, fontSize: size * 0.45 }}>
            {username?.[0]?.toUpperCase()}
        </div>
    );
}