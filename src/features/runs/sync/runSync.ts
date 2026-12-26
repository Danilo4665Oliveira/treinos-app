import { ApiError } from '@/services/api';

import type { RunsApi } from '../api/runsApi';
import type { RunRepository } from '../history/runHistoryRepository';
import { sortRunsNewestFirst } from '../history/serialization';
import type { StoredRun } from '../types';

/**
 * Sincronização do histórico local com a API (local primeiro):
 * - toda corrida é salva antes no aparelho, sem `ownerId` (pendente);
 * - logado, as pendentes vão para `POST /runs`; ao dar certo, o registro local troca o id pelo uuid da API
 *   e ganha `ownerId` — por isso local e API se mesclam pelo id, sem duplicar;
 * - o histórico logado vem de `GET /runs` (+ pendentes) e fica em cache no aparelho para uso offline;
 * - visitante vê só as corridas pendentes (as já salvas em alguma conta ficam com a conta).
 */

export interface RunListResult {
  runs: StoredRun[];
  /** Mensagem quando a API não pôde ser consultada (lista veio só do aparelho). */
  remoteError: string | null;
}

/** Falha de rede/servidor que não deve apagar nem duplicar nada: tenta de novo depois. */
const isTransient = (e: unknown) => !(e instanceof ApiError) || e.status === 0 || e.status === 401 || e.status >= 500;

const runKey = (r: StoredRun) => `${r.type}|${Date.parse(r.startedAt)}`;

/** Da conta logada, ou pendente feita por ela ou como visitante. Corridas de outra conta nunca aparecem. */
const visibleTo = (userId: string | null) => (r: StoredRun) =>
  r.ownerId ? r.ownerId === userId : !r.pendingFor || r.pendingFor === userId;

export function createRunSync({ repo, api }: { repo: RunRepository; api: RunsApi }) {
  let inFlight: Promise<number> | null = null;
  /** Pendentes apagadas pelo usuário: um envio em andamento não pode gravá-las (ou desfaz o que gravou). */
  const deleted = new Set<string>();
  /** Id local → corrida já enviada, para apagar a certa quando a tela ainda mostra o id antigo. */
  const uploadedAs = new Map<string, StoredRun>();

  /** Envia as corridas pendentes; devolve quantas foram enviadas. Chamadas simultâneas compartilham o envio. */
  function syncPending(userId: string): Promise<number> {
    if (inFlight) return inFlight;
    inFlight = (async () => {
      let sent = 0;
      const pending = (await repo.list()).filter((r) => !r.ownerId && visibleTo(userId)(r));
      if (pending.length === 0) return 0;
      // Um POST que gravou mas cuja resposta se perdeu não pode virar duplicata: a API não tem chave de
      // idempotência, então a corrida já enviada é reconhecida pelo tipo + instante de início.
      let remote: StoredRun[];
      try {
        remote = await api.list();
      } catch {
        return 0;
      }
      const uploaded = new Map(remote.map((r) => [runKey(r), r]));
      for (const listed of [...pending].reverse()) {
        if (deleted.has(listed.id)) continue;
        try {
          const existing = uploaded.get(runKey(listed));
          const local = existing ? null : await repo.get(listed.id);
          if (!existing && !local) continue;
          const saved = existing ?? (await api.create(local!));
          if (deleted.has(listed.id)) {
            await api.remove(saved.id).catch(() => {});
            continue;
          }
          const run = { ...saved, ownerId: userId };
          uploadedAs.set(listed.id, run);
          await repo.rekey(listed.id, run);
          if (!existing) sent++;
        } catch (e) {
          // Sem rede ou sessão expirada: para e tenta na próxima sincronização. Erro de validação (400) só pula
          // esta corrida, que continua salva no aparelho.
          if (isTransient(e)) break;
        }
      }
      return sent;
    })().finally(() => {
      inFlight = null;
    });
    return inFlight;
  }

  async function list(userId: string | null): Promise<RunListResult> {
    if (!userId) return { runs: (await repo.list()).filter(visibleTo(null)), remoteError: null };
    await syncPending(userId).catch(() => 0);
    try {
      const remote = await api.list();
      const remoteIds = new Set(remote.map((r) => r.id));
      const local = await repo.list();
      // Apagadas na conta por outro aparelho saem do cache.
      const gone = local.filter((r) => r.ownerId === userId && !remoteIds.has(r.id)).map((r) => r.id);
      if (gone.length > 0) await repo.removeMany(gone);
      const owned = remote.map((r) => ({ ...r, ownerId: userId }));
      await repo.put(owned);
      const pending = local.filter((r) => !r.ownerId && visibleTo(userId)(r) && !remoteIds.has(r.id));
      return { runs: sortRunsNewestFirst([...owned, ...pending]), remoteError: null };
    } catch (e) {
      const runs = (await repo.list()).filter(visibleTo(userId));
      return { runs, remoteError: e instanceof Error ? e.message : 'Falha ao carregar da conta.' };
    }
  }

  /** Detalhe com o trajeto: da API quando a corrida é da conta (e fica em cache), senão do aparelho. */
  async function get(id: string, userId: string | null): Promise<StoredRun | null> {
    const local = await repo.get(id);
    if (local && !visibleTo(userId)(local)) return null;
    if (!userId || (local && !local.ownerId)) return local;
    try {
      const remote = await api.get(id);
      if (!remote) {
        if (local) await repo.removeMany([id]);
        return null;
      }
      const owned = { ...remote, ownerId: userId };
      await repo.put([owned]);
      return owned;
    } catch (e) {
      if (local) return local;
      throw e;
    }
  }

  /** Apaga na conta (se estiver lá) e no aparelho. Sem conexão, a corrida da conta não é apagada. */
  async function remove(shown: StoredRun, userId: string | null): Promise<void> {
    const run = (!shown.ownerId && uploadedAs.get(shown.id)) || shown;
    if (!run.ownerId) deleted.add(run.id);
    if (run.ownerId) {
      if (run.ownerId !== userId) throw new Error('Entre na conta desta corrida para apagá-la.');
      await api.remove(run.id);
    }
    await repo.remove(run.id);
  }

  return { syncPending, list, get, remove };
}

export type RunSync = ReturnType<typeof createRunSync>;
