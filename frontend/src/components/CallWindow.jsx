import { useEffect, useRef } from "react";

function VideoView({ stream, muted, className }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);

  return (
    <video ref={ref} autoPlay playsInline muted={muted} className={className} />
  );
}

const STATUS_TEXT = {
  calling: "Aranıyor…",
  incoming: "Arama geliyor",
  connecting: "Bağlanıyor…",
  "in-call": "Görüşme sürüyor",
};

export default function CallWindow({ call }) {
  const { status, peer, localStream, remoteStream, accept, reject, hangUp } =
    call;

  if (status === "idle" || !peer) return null;

  return (
    <div className="call-overlay">
      <div className="call-window">
        <div className="call-title">{peer.username}</div>
        <div className="call-status">
          {peer.video ? "Görüntülü" : "Sesli"} · {STATUS_TEXT[status]}
        </div>

        {peer.video ? (
          <div className="call-videos">
            <VideoView stream={remoteStream} className="remote-video" />
            <VideoView stream={localStream} muted className="local-video" />
          </div>
        ) : (
          <VideoView stream={remoteStream} className="audio-only" />
        )}

        <div className="call-buttons">
          {status === "incoming" ? (
            <>
              <button type="button" className="call-accept" onClick={accept}>
                Kabul et
              </button>
              <button type="button" className="call-end" onClick={reject}>
                Reddet
              </button>
            </>
          ) : (
            <button type="button" className="call-end" onClick={hangUp}>
              Kapat
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
