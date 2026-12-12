"use client";

import { useCallback, useEffect, useState } from "react";
import { ensureSession } from "@/lib/supabase-browser";
import type { Database } from "@/types/database";

type History =
  Database["public"]["Functions"]["kantou_history"]["Returns"];

type Ranking =
  Database["public"]["Functions"]["kantou_ranking"]["Returns"];

export default function PartyHistory({
  roomId,
  rankingEnabled
}: {
  roomId: string;
  rankingEnabled: boolean;
}) {
  const [history, setHistory] = useState<History>([]);
  const [ranking, setRanking] = useState<Ranking>([]);
  const [tab, setTab] = useState<"history" | "ranking">("history");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const supabase = await ensureSession();

      const [h, r] = await Promise.all([
        supabase.rpc("kantou_history", {
          p_room_id: roomId
        }),
        supabase.rpc("kantou_ranking", {
          p_room_id: roomId
        })
      ]);

      if (h.error) throw h.error;
      if (r.error) throw r.error;

      setHistory(h.data ?? []);
      setRanking(r.data ?? []);
      setError("");
    } catch {
      setError("Nao foi possivel atualizar os resultados.");
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    const first = window.setTimeout(() => void refresh(), 0);

    const interval = window.setInterval(
      () => void refresh(), 10000
    );

    return () => {
      window.clearTimeout(first);
      window.clearInterval(interval);
    };
  }, [refresh]);

  return (
    <section className="party-card kantou-history">
      <span className="party-eyebrow">KANTOU RESULTS</span>
      <h2>Memorias da festa</h2>

      <div className="party-tabs">
        <button
          className={tab === "history" ? "selected" : ""}
          onClick={() => setTab("history")}
        >
          Historico
        </button>
        {rankingEnabled && (
          <button
            className={tab === "ranking" ? "selected" : ""}
            onClick={() => setTab("ranking")}
          >
            Ranking
          </button>
        )}
      </div>

      <button
        className="party-outline"
        onClick={() => void refresh()}
      >
        Atualizar resultados
      </button>

      {loading && <p>Carregando resultados...</p>}
      {error && <p role="alert">{error}</p>}

      {!loading && (tab === "history" || !rankingEnabled) && (
        <>
          <p>{history.length} apresentacoes registradas.</p>

          {!history.length && (
            <p>As apresentacoes concluidas aparecerao aqui.</p>
          )}

          <div className="kantou-history-list">
            {history.map(item => (
              <article
                key={item.performance_id}
                className="kantou-history-item"
              >
                <div>
                  <strong>{item.song_title}</strong>
                  <small>{item.singer}</small>
                  <small>
                    {item.status === "skipped"
                      ? "Apresentacao pulada"
                      : "Apresentacao concluida"}
                  </small>
                </div>
                <div className="kantou-score">
                  {item.final_score !== null
                    ? <>
    <strong>{item.final_score}</strong>
    <small>
        {item.evaluation_method === "party_fun_v1"
            ? "Nota recreativa"
            : item.evaluation_method === "local_vocal_stability_v1"
                ? "Estabilidade vocal"
                : "Nota musical"}
    </small>
</>
                    : item.stability_score !== null
                      ? <>
                          <strong>{item.stability_score}%</strong>
                          <small>Estabilidade</small>
                        </>
                      : <small>Sem avaliacao</small>}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {!loading && tab === "ranking" && rankingEnabled && (
        <>
          {!ranking.length && (
            <p>
              Ainda nao existem notas registradas.
              Cante para participar do ranking da festa!
            </p>
          )}

          {ranking.map((item, index) => (
            <article
              key={item.member_id}
              className="kantou-history-item"
            >
              <span className="kantou-rank">{index + 1}</span>
              <div>
                <strong>{item.display_name}</strong>
                <small>{item.performances} apresentacoes</small>
              </div>
              <div className="kantou-score">
                <strong>{item.average_score}</strong>
                <small>Media da festa</small>
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}