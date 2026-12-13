import { useEffect, useRef, useState } from "react";

const ICE_SERVERS = [{ urls: "stun:stun.l.google.com:19302" }];

export default function useCall(connection) {
  const [status, setStatus] = useState("idle");
  const [peer, setPeer] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);

  const pcRef = useRef(null);
  const localRef = useRef(null);
  const peerRef = useRef(null);
  const statusRef = useRef("idle");
  const pendingIce = useRef([]);

  function changeStatus(value) {
    statusRef.current = value;
    setStatus(value);
  }

  function changePeer(value) {
    peerRef.current = value;
    setPeer(value);
  }

  function cleanup() {
    pcRef.current?.close();
    pcRef.current = null;
    localRef.current?.getTracks().forEach((t) => t.stop());
    localRef.current = null;
    pendingIce.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    changePeer(null);
    changeStatus("idle");
  }

  async function openMedia(video) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
    localRef.current = stream;
    setLocalStream(stream);
  }

  function createPeer(conversationId) {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    localRef.current.getTracks().forEach((t) => pc.addTrack(t, localRef.current));

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        connection.invoke("SendSignal", conversationId, "ice", JSON.stringify(e.candidate));
      }
    };

    pc.ontrack = (e) => {
      setRemoteStream(e.streams[0]);
      changeStatus("in-call");
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") cleanup();
    };

    pcRef.current = pc;
    return pc;
  }

  async function startCall(conversationId, username, video) {
    if (statusRef.current !== "idle") return;

    try {
      await openMedia(video);
    } catch {
      alert("Kamera veya mikrofona erişilemedi.");
      return;
    }

    changePeer({ conversationId, username, video });
    changeStatus("calling");

    try {
      await connection.invoke("CallUser", conversationId, video);
    } catch (err) {
      alert(err.message.split("HubException: ")[1] ?? "Arama başlatılamadı.");
      cleanup();
    }
  }

  async function accept() {
    const p = peerRef.current;

    try {
      await openMedia(p.video);
    } catch {
      alert("Kamera veya mikrofona erişilemedi.");
      reject();
      return;
    }

    createPeer(p.conversationId);
    changeStatus("connecting");
    await connection.invoke("AnswerCall", p.conversationId, true);
  }

  function reject() {
    const p = peerRef.current;
    if (p) connection.invoke("AnswerCall", p.conversationId, false);
    cleanup();
  }

  function hangUp() {
    const p = peerRef.current;
    if (p) connection.invoke("EndCall", p.conversationId);
    cleanup();
  }

  useEffect(() => {
    if (!connection) return;

    function handleIncoming({ conversationId, fromUsername, video }) {
      if (statusRef.current !== "idle") {
        connection.invoke("AnswerCall", conversationId, false);
        return;
      }
      changePeer({ conversationId, username: fromUsername, video });
      changeStatus("incoming");
    }

    async function handleAnswered({ conversationId, accepted }) {
      if (peerRef.current?.conversationId !== conversationId) return;
      if (statusRef.current !== "calling") return;

      if (!accepted) {
        alert("Arama reddedildi.");
        cleanup();
        return;
      }

      changeStatus("connecting");
      const pc = createPeer(conversationId);
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      connection.invoke("SendSignal", conversationId, "offer", JSON.stringify(offer));
    }

    async function handleSignal({ conversationId, type, data }) {
      const pc = pcRef.current;
      if (!pc || peerRef.current?.conversationId !== conversationId) return;

      const payload = JSON.parse(data);

      if (type === "ice") {
        if (pc.remoteDescription) await pc.addIceCandidate(payload);
        else pendingIce.current.push(payload);
        return;
      }

      await pc.setRemoteDescription(payload);
      for (const candidate of pendingIce.current) {
        await pc.addIceCandidate(candidate);
      }
      pendingIce.current = [];

      if (type === "offer") {
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        connection.invoke("SendSignal", conversationId, "answer", JSON.stringify(answer));
      }
    }

    function handleEnded({ conversationId }) {
      if (peerRef.current?.conversationId !== conversationId) return;
      cleanup();
    }

    connection.on("IncomingCall", handleIncoming);
    connection.on("CallAnswered", handleAnswered);
    connection.on("Signal", handleSignal);
    connection.on("CallEnded", handleEnded);

    return () => {
      connection.off("IncomingCall", handleIncoming);
      connection.off("CallAnswered", handleAnswered);
      connection.off("Signal", handleSignal);
      connection.off("CallEnded", handleEnded);
    };
  }, [connection]);

  useEffect(() => {
    return () => {
      pcRef.current?.close();
      localRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return { status, peer, localStream, remoteStream, startCall, accept, reject, hangUp };
}