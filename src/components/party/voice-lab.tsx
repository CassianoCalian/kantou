"use client";

import { useEffect, useRef, useState } from "react";
import {
  MicrophoneEngine,
  type MicrophoneReading
} from "@/lib/voice/microphone";
import { voiceSession } from "@/lib/voice/session";
import { ensureSession } from "@/lib/supabase-browser";
import type { PartyRoom } from "@/types/party";

type Props = {
  room: PartyRoom;
  onRefresh: () => Promise<void>;
};

export default function VoiceLab({ room, onRefresh }: Props) {
  const engine = useRef<MicrophoneEngine | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] =
    useState<MicrophoneReading | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    voiceSession.configure(room.voice_enabled);
  }, [room.voice_enabled]);

  useEffect(() => {
    const microphone = new MicrophoneEngine();
    engine.current = microphone;

    let disposed = false;

    async function updateDevices() {
      try {
        const result = await MicrophoneEngine.devices();

        if (!disposed) setDevices(result);
      } catch {
        if (!disposed) setMessage("Dispositivos indisponiveis.");
      }
    }

    void updateDevices();

    navigator.mediaDevices?.addEventListener(
      "devicechange", updateDevices
    );

    return () => {
      disposed = true;

      navigator.mediaDevices?.removeEventListener(
        "devicechange", updateDevices
      );

      voiceSession.configure(false);
      void microphone.stop();
      engine.current = null;
    };
  }, []);

  async function start() {
    if (!engine.current || busy) return;

    setBusy(true);
    setMessage("");

    try {
      if (!MicrophoneEngine.supported()) {
        throw new Error(
          "Abra o KANTOU em localhost ou HTTPS para usar o microfone."
        );
      }

      await engine.current.start(
        deviceId || undefined,
        value => {
          setReading(value);
          voiceSession.add(value);
        }
      );

      setActive(true);
      setDevices(await MicrophoneEngine.devices());
      setMessage("Microfone conectado.");
    } catch (error) {
      setActive(false);
      setMessage(
        error instanceof Error
          ? error.message
          : "Microfone indisponivel."
      );
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    await engine.current?.stop();
    setActive(false);
    setReading(null);
    voiceSession.reset();
    setMessage("Microfone desligado.");
  }

  async function settings(
    values: Partial<Pick<
      PartyRoom,
      "voice_enabled" | "ranking_enabled" | "results_seconds"
    >>
  ) {
    if (busy) return;

    setBusy(true);

    try {
      const supabase = await ensureSession();

      const { error } = await supabase.rpc(
        "kantou_voice_settings",
        {
          p_room_id: room.id,
          p_voice_enabled:
            values.voice_enabled ?? room.voice_enabled,
          p_ranking_enabled:
            values.ranking_enabled ?? room.ranking_enabled,
          p_results_seconds:
            values.results_seconds ?? room.results_seconds
        }
      );

      if (error) throw error;

      await onRefresh();

      setMessage("Configuracoes salvas.");
    } catch {
      setMessage("Nao foi possivel salvar as configuracoes.");
    } finally {
      setBusy(false);
    }
  }

  const db = reading?.db ?? -60;

  const level = Math.max(
    0, Math.min(100, (db + 60) / 60 * 100)
  );

  return (
    <section className="party-card kantou-voice-lab">
      <span className="party-eyebrow">KANTOU VOICE</span>
      <h2>Estudio vocal</h2>

      <p>
        Analise local de audio. Nenhuma gravacao
        e enviada ao servidor.
      </p>

      <label className="kantou-switch">
        Avaliacao vocal
        <input
          type="checkbox"
          checked={room.voice_enabled}
          disabled={busy}
          onChange={event => void settings({
            voice_enabled: event.target.checked
          })}
        />
      </label>

      <label className="kantou-switch">
        Ranking da festa
        <input
          type="checkbox"
          checked={room.ranking_enabled}
          disabled={busy}
          onChange={event => void settings({
            ranking_enabled: event.target.checked
          })}
        />
      </label>

      <label htmlFor="kantou-mic">Dispositivo de entrada</label>

      <select
        id="kantou-mic"
        value={deviceId}
        disabled={active || busy}
        onChange={event => setDeviceId(event.target.value)}
      >
        <option value="">Microfone padrao</option>

        {devices.map((device, index) => (
          <option
            key={device.deviceId || index}
            value={device.deviceId}
          >
            {device.label || `Microfone ${index + 1}`}
          </option>
        ))}
      </select>

      <div className="kantou-meter-label">
        <span>Nivel de entrada</span>
        <strong>{active ? `${db.toFixed(1)} dBFS` : "--"}</strong>
      </div>

      <div
        className="kantou-meter"
        role="meter"
        aria-label="Nivel do microfone"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(level)}
      >
        <div style={{ width: `${level}%` }} />
      </div>

      <div className="kantou-voice-stats">
        <div>
          <small>Frequencia</small>
          <strong>
            {reading?.pitch
              ? `${reading.pitch.frequency.toFixed(1)} Hz`
              : "--"}
          </strong>
        </div>
        <div>
          <small>Nota</small>
          <strong>{reading?.pitch?.note ?? "--"}</strong>
        </div>
        <div>
          <small>Sinal</small>
          <strong>
            {!active ? "Desligado" :
              reading?.clipping ? "Saturado" :
              reading?.pitch ? "Detectado" : "Aguardando"}
          </strong>
        </div>
        <div>
          <small>Confianca</small>
          <strong>
            {reading?.pitch
              ? `${Math.round(reading.pitch.confidence * 100)}%`
              : "--"}
          </strong>
        </div>
      </div>

      <button
        className="party-gold"
        disabled={busy}
        onClick={() => void (active ? stop() : start())}
      >
        {busy ? "Aguarde..." :
          active ? "Desligar microfone" : "Ativar e testar microfone"}
      </button>

      {message && <p role="status">{message}</p>}

      <small>
        Sem microfone, a festa funciona normalmente.
        A estabilidade vocal nao equivale a afinacao musical.
      </small>
    </section>
  );
}