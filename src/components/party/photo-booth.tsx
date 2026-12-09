"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Download, X } from "lucide-react";

export default function PhotoBooth({
  singer,
  title
}: {
  singer: string;
  title: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const mounted = useRef(true);
  const generation = useRef(0);
  const [open, setOpen] = useState(false);
  const [opening, setOpening] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [count, setCount] = useState(0);
  const [photo, setPhoto] = useState("");
  const [photoName, setPhotoName] = useState("kantou.jpg");
  const [message, setMessage] = useState("");

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      stream.current?.getTracks().forEach(t => t.stop());
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  useEffect(() => {
    if (open && video.current && stream.current) {
      video.current.srcObject = stream.current;
      void video.current.play().catch(() => {});
    }
  }, [open]);

  function close() {
    generation.current++;
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach(t => t.stop());
    stream.current = null;
    setCount(0);
    setOpen(false);
    setOpening(false);
    setCapturing(false);
    setPhoto("");
    setMessage("");
  }

  async function start() {
    if (opening || open) return;

    setMessage("");

    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setMessage("Webcam indisponível neste navegador.");
      return;
    }

    const request = ++generation.current;
    setOpening(true);

    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      });

      if (!mounted.current || request !== generation.current) {
        media.getTracks().forEach(t => t.stop());
        return;
      }

      stream.current = media;
      setPhoto("");
      setOpen(true);
    } catch {
      if (mounted.current && request === generation.current) {
        setMessage("Nenhuma webcam disponível ou acesso não autorizado.");
      }
    } finally {
      if (mounted.current && request === generation.current) {
        setOpening(false);
      }
    }
  }

  async function capture() {
    const source = video.current;

    if (!source?.videoWidth || !source.videoHeight) {
      setMessage("Aguarde a inicialização da câmera.");
      return;
    }

    const request = generation.current;
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 1000;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      setMessage("Não foi possível preparar a fotografia.");
      return;
    }

    const gradient = ctx.createLinearGradient(0, 0, 1200, 1000);
    gradient.addColorStop(0, "#35134c");
    gradient.addColorStop(.5, "#100919");
    gradient.addColorStop(1, "#4a2159");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1200, 1000);

    const scale = Math.max(
      1100 / source.videoWidth,
      650 / source.videoHeight
    );

    ctx.save();
    ctx.beginPath();
    ctx.rect(50, 170, 1100, 650);
    ctx.clip();

    ctx.drawImage(
      source,
      600 - source.videoWidth * scale / 2,
      495 - source.videoHeight * scale / 2,
      source.videoWidth * scale,
      source.videoHeight * scale
    );

    ctx.restore();

    ctx.strokeStyle = "#e8bf70";
    ctx.lineWidth = 5;
    ctx.strokeRect(25, 25, 1150, 950);
    ctx.strokeRect(50, 170, 1100, 650);

    const logo = new window.Image();
    logo.src = "/kantou-transparent.webp";

    try {
      await logo.decode();
      const h = 130;
      const w = logo.width * h / logo.height;
      ctx.drawImage(logo, 600 - w / 2, 30, w, h);
    } catch {
      ctx.fillStyle = "#e8bf70";
      ctx.font = "bold 55px Arial";
      ctx.textAlign = "center";
      ctx.fillText("KANTOU", 600, 110);
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe5a3";
    ctx.font = "bold 36px Arial";
    ctx.fillText(singer || "Estrela da noite", 600, 875, 1080);

    ctx.fillStyle = "#ffffff";
    ctx.font = "25px Arial";
    ctx.fillText(title || "KANTOU Show", 600, 915, 1080);

    ctx.font = "18px Arial";
    ctx.fillText(
      new Date().toLocaleDateString("pt-BR"),
      600, 950
    );

    if (!mounted.current || request !== generation.current) return;

    setPhotoName(`kantou-${Date.now()}.jpg`);
    setPhoto(canvas.toDataURL("image/jpeg", .9));
    stream.current?.getTracks().forEach(t => t.stop());
    stream.current = null;
  }

  function countdown() {
    if (timer.current || capturing || photo) return;

    const request = generation.current;
    setMessage("");
    setCapturing(true);
    let remaining = 3;
    setCount(remaining);

    timer.current = setInterval(() => {
      remaining--;
      setCount(remaining);

      if (remaining <= 0) {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        void capture().catch(() => {
          if (mounted.current && request === generation.current) {
            setMessage("Não foi possível capturar a fotografia. Tente novamente.");
          }
        }).finally(() => {
          if (mounted.current && request === generation.current) {
            setCapturing(false);
          }
        });
      }
    }, 1000);
  }

  return (
    <section className="party-card show-photo">
      <span className="party-eyebrow">KANTOU MEMORIES</span>
      <h2>Cabine fotográfica</h2>
      <p>Registre sua apresentação com uma moldura exclusiva.</p>

      {!open && (
        <button
          className="party-outline"
          disabled={opening}
          onClick={() => void start()}
        >
          <Camera size={19} />
          {opening ? "Abrindo câmera..." : "Ativar webcam"}
        </button>
      )}

      {message && <p role="status">{message}</p>}

      {open && (
        <div className="show-photo-panel">
          <button className="show-close" onClick={close}
            aria-label="Fechar câmera">
            <X size={22} />
          </button>

          {photo ? (
            <>
              <div
                className="show-photo-preview"
                role="img"
                aria-label="Fotografia com moldura KANTOU"
                style={{ backgroundImage: `url("${photo}")` }}
              />

              <a
                className="party-gold"
                href={photo}
                download={photoName}
              >
                <Download size={18} /> Salvar fotografia
              </a>

              <button className="party-outline" onClick={close}>
                Concluir
              </button>
            </>
          ) : (
            <>
              <div className="show-camera-frame">
                <video ref={video} autoPlay muted playsInline />
                {count > 0 && (
                  <strong className="show-camera-count">{count}</strong>
                )}
              </div>

              <button className="party-gold"
                disabled={capturing} onClick={countdown}>
                <Camera size={19} /> {capturing && count === 0 ? "Preparando foto..." : "Tirar foto"}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
