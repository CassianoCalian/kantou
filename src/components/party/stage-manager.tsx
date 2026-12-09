"use client";

import { useEffect, useState } from "react";
import { Monitor, Laptop, Wifi } from "lucide-react";
import QRCode from "qrcode";
import { ensureSession } from "@/lib/supabase-browser";
import type { Database } from "@/types/database";
import type { PartyRoom } from "@/types/party";

type Device = Database["public"]["Functions"]["kantou_stage_devices"]["Returns"][number];

export default function StageManager({
  room,
  playing,
  onRefresh
}: {
  room: PartyRoom;
  playing: boolean;
  onRefresh: () => Promise<void>;
}) {
  const [devices, setDevices] = useState<Device[]>([]);
  const [token, setToken] = useState("");
  const [invite, setInvite] = useState("");
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const client = await ensureSession();

        const result = await client.rpc(
          "kantou_stage_devices",
          { p_room_id: room.id }
        );

        if (result.error) throw result.error;

        if (!disposed) setDevices(result.data ?? []);
      } catch {
        if (!disposed) {
          setMessage("Nao foi possivel consultar os palcos.");
        }
      } finally {
        if (!disposed) timer = setTimeout(load, 3000);
      }
    }

    void load();

    return () => {
      disposed = true;
      clearTimeout(timer);
    };
  }, [room.id]);

  async function createPairing(hdmi: boolean) {
    if (busy || playing) return;

    const popup = hdmi
      ? window.open(
          "about:blank",
          "kantou-stage",
          "popup=yes,width=1280,height=720,resizable=yes,scrollbars=yes"
        )
      : null;

    if (hdmi && !popup) {
      setMessage("Permita pop-ups no navegador.");
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const client = await ensureSession();

      const result = await client.rpc(
        "kantou_create_stage_pairing",
        { p_room_id: room.id }
      );

      if (result.error || !result.data) {
        throw result.error ?? new Error("Convite indisponivel.");
      }

      const url = new URL("/stage", window.location.origin);

      url.hash = new URLSearchParams({
        token: result.data,
        mode: hdmi ? "hdmi" : "remote"
      }).toString();

      if (popup) {
        popup.opener = null;
        popup.location.replace(url.toString());

        setMessage(
          "Confirme o pareamento na nova janela e selecione o palco abaixo."
        );
      } else {
        setToken(result.data);
        setInvite(url.toString());
        setQr(await QRCode.toDataURL(url.toString(), {
          width: 240,
          margin: 2
        }));

        setMessage("Convite privado valido por 5 minutos.");
      }
    } catch {
      popup?.close();
      setMessage("Nao foi possivel criar o convite.");
    } finally {
      setBusy(false);
    }
  }

  async function selectDevice(id: string | null) {
    if (busy || playing) return;

    setBusy(true);

    try {
      const client = await ensureSession();

      const result = await client.rpc(
        "kantou_activate_stage",
        {
          p_room_id: room.id,
          p_device_id: id
        }
      );

      if (result.error || !result.data) {
        throw result.error ?? new Error("Palco indisponivel.");
      }

      await onRefresh();

      setMessage(id
        ? "Palco externo selecionado."
        : "Apresentacao neste computador."
      );

      setToken("");
      setQr("");
      setInvite("");
    } catch {
      setMessage("Nao foi possivel selecionar o palco.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect(id: string) {
    if (busy || playing) return;

    setBusy(true);

    try {
      const client = await ensureSession();

      if (room.stage_device_id === id) {
        const change = await client.rpc(
          "kantou_activate_stage",
          { p_room_id: room.id, p_device_id: null }
        );

        if (change.error || !change.data) {
          throw new Error("Nao foi possivel trocar o palco.");
        }
      }

      const result = await client.rpc(
        "kantou_disconnect_device",
        { p_room_id: room.id, p_device_id: id }
      );

      if (result.error || !result.data) {
        throw new Error("Nao foi possivel desconectar.");
      }

      setDevices(old => old.filter(device => device.id !== id));
      await onRefresh();
      setMessage("Dispositivo desconectado.");
    } catch {
      setMessage("Falha ao desconectar o dispositivo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="party-card kantou-stage-manager">
      <span className="party-eyebrow">KANTOU STAGE</span>
      <h2>Onde vamos cantar?</h2>

      <button
        className="party-outline"
        disabled={busy || playing}
        onClick={() => void selectDevice(null)}
      >
        <Laptop size={18} />
        Neste computador
        {!room.stage_device_id && " - Ativo"}
      </button>

      <button
        className="party-outline"
        disabled={busy || playing}
        onClick={() => void createPairing(true)}
      >
        <Monitor size={18} />
        Abrir palco HDMI
      </button>

      <button
        className="party-outline"
        disabled={busy || playing}
        onClick={() => void createPairing(false)}
      >
        <Wifi size={18} />
        Parear televisao independente
      </button>

      {playing && (
        <small>Troque o palco entre as apresentacoes.</small>
      )}

      {invite && (
        <div className="kantou-stage-pairing">
          {qr && (
            <div
              className="party-qr"
              role="img"
              aria-label="Convite privado do palco"
              style={{ backgroundImage: `url("${qr}")` }}
            />
          )}

          <p>Abra /stage na televisao e informe o codigo.</p>

          <input
            readOnly
            value={token}
            aria-label="Codigo privado"
            onFocus={event => event.target.select()}
          />

          <input
            readOnly
            value={invite}
            aria-label="Link privado"
            onFocus={event => event.target.select()}
          />
        </div>
      )}

      {devices.map(device => (
        <div className="kantou-stage-device" key={device.id}>
          <strong>{device.device_name}</strong>

          <small>
            {room.stage_device_id === device.id
              ? "Palco selecionado"
              : "Pareado"}
          </small>

          <button
            className="party-gold"
            disabled={
              busy || playing ||
              room.stage_device_id === device.id
            }
            onClick={() => void selectDevice(device.id)}
          >
            Usar este palco
          </button>

          <button
            className="party-outline"
            disabled={busy || playing}
            onClick={() => void disconnect(device.id)}
          >
            Desconectar
          </button>
        </div>
      ))}

      {message && <small role="status">{message}</small>}
    </section>
  );
}