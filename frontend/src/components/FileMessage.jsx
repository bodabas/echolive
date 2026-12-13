import { useEffect, useState } from "react";
import client from "../api/client";

function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

export default function FileMessage({ message, onLoad }) {
    const [imageUrl, setImageUrl] = useState(null);
    const url = `/conversations/${message.conversationId}/messages/${message.id}/file`;

    useEffect(() => {
        if (message.type !== 'Image') return;
        let ignore = false;
        let objectUrl = null;

        client.get(url, { responseType: 'blob' }).then((res) => {
            if (ignore) return;
            objectUrl = URL.createObjectURL(res.data);
            setImageUrl(objectUrl);
        });

        return () => {
            ignore = true;
            if (objectUrl) URL.revokeObjectURL(objectUrl);
        };
    }, [url, message.type]);

    async function handleDownload() {
        const res = await client.get(url, { responseType: 'blob' });
        const objectUrl = URL.createObjectURL(res.data);
        const a = document.createElement('a');
        a.href = objectUrl;
        a.download = message.fileName;
        a.click();
        URL.revokeObjectURL(objectUrl);
    }

    if (message.type === 'Image') {
        return imageUrl
            ? <img src={imageUrl} alt={message.fileName} className="message-image" onClick={handleDownload} onLoad={onLoad} />
            : <div className="message-file">Resim yükleniyor…</div>;
    }

    return (
        <button type="button" className="message-file" onClick={handleDownload}>
            📎 {message.fileName} ({formatSize(message.fileSize)})
        </button>
    );
}