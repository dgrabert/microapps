import type { MicroApp } from "../base.ts";

/** Atendente elegível para a roleta de distribuição. */
export type RoletaAtendente = {
  nome?: string;
  email: string;
  telefone?: string;
  external_id?: string;
};

type RoletaHistoricoAtendente = {
  atendente_email: string;
  id_user: string;
  timestamp: string;
  nome_roleta: string;
};

type RoletaConfigAtendente = {
  peso?: number;
};

const TEMPO_SEM_LEAD_PADRAO_SEGUNDOS = 60 * 60;
const JANELA_ONLINE_PADRAO_MINUTOS = 10;

function parseTimestampComFuso(value: unknown): number | null {
  if (
    typeof value !== "string" ||
    !/(?:Z|[+-]\d{2}:\d{2})$/.test(value)
  ) return null;
  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? null : timestamp;
}

/** Distribui conversas entre atendentes configurados no Chatwoot. */
export class RoletaChatwoot {
  /** Motivo usado para selecionar o atendente mais recente. */
  public motivoEscolha?: "only_one" | "next" | "next_online" | "next_fallback";
  private agora: () => Date;

  /** Cria uma roleta vinculada a um Microapp e a um identificador estável. */
  constructor(
    private options: {
      microapp: MicroApp;
      id_roleta: string;
      atendentes?: readonly RoletaAtendente[];
      somente_atendentes_online?: boolean;
      ordenacao_por_recencia?: boolean;
      priorizar_corretores_online?: boolean;
      janela_online_minutos?: number;
      config_atendentes?: Record<string, RoletaConfigAtendente>;
      agora?: () => Date;
    },
  ) {
    this.agora = options.agora ?? (() => new Date());
  }

  /** Retorna a chave que armazena o último e-mail selecionado. */
  chave_email(): string {
    return `roleta:email:${this.options.id_roleta}`;
  }

  /** Retorna a chave que armazena o índice atual. */
  chave_index(): string {
    return `roleta:idx:${this.options.id_roleta}`;
  }

  /** Retorna a chave que armazena a configuração dos atendentes. */
  chave_atendentes(): string {
    return `roleta:atendentes:${this.options.id_roleta}`;
  }

  /** Retorna a chave do histórico compartilhado de distribuições. */
  chave_historico_atendentes(): string {
    return "roleta:historico_atendentes";
  }

  /**
   * Sorteia o próximo atendente da roleta sem atribuir no Chatwoot.
   * Persiste a lista de atendentes e incrementa o índice da roleta.
   */
  async girar(): Promise<RoletaAtendente | null> {
    // imagina que temos a seguinte roleta com os atendentes A, B, C, D
    //
    // 0 1 2 3  -- indice
    // A B C D  -- email
    //
    // na primeira vez ao ser utilizada, ela nao esta em nenhum atendente
    // podemos dizer que o indice atual é -1
    //
    // - encontramos o indice do atual na roleta (no caso vai ser -1)
    // - tiramos o atual da roleta (no-op, nao tem indice -1 no array)
    // - tentamos escolher a partir do atual e damos uma volta completa
    // - no caso de -1, apenas pulamos e tentamos escolher a partir do 0
    //
    // SITUACAO: HAPPY PATH
    //
    // 1a tentativa
    // |
    // v
    // 0 1 2 3
    // A B C D
    //
    // escolhemos esse, setamos o email do atual para A e o indice para 0
    //
    //
    //
    // SITUACAO: NINGUEM ONLINE
    //
    // 1a tentativa
    // |
    // v
    // 0 1 2 3
    // A B C D
    //
    // 2a tentativa
    //   |
    //   v
    // 0 1 2 3
    // A B C D
    //
    // 3a tentativa
    //     |
    //     v
    // 0 1 2 3
    // A B C D
    //
    // 4a tentativa
    //       |
    //       v
    // 0 1 2 3
    // A B C D
    //
    // 5a tentativa: fallback, mesmo que nao esteja online, eh escolhido por ser o proximo
    // |
    // v
    // 0 1 2 3
    // A B C D
    //
    //
    // tentamos (atendentes.length+1 = 5) vezes, porque ai o ultimo testado sera o proximo da roleta,
    // mesmo que nenhum esteja disponivel
    //
    //
    //
    // SITUACAO: EXISTE UM CORRETOR ATUAL
    // atual: corretor C
    //
    //     |
    //     v
    // 0 1 2 3
    // A B C D
    //
    // tentamos pegar pelo email, se falhar, pegamos pelo indice mesmo
    // pegamos o indice dele e setamos o indice atual = 2
    // filtramos o indice atual da roleta
    //
    // atual passa a ser o D:
    //       |
    //       v
    // 0 1 _ 2
    // A B C D
    //
    // tentamos o D, se nao funcionar, tentamos 3+1 vezes, caindo no D como fallback
    //
    //
    //
    // SITUACAO: CORRETOR SAIU
    //
    // E se estiver no corretor D e ele sair?
    //
    // Antes: idx=3, email=D
    //       |
    //       v
    // 0 1 2 3
    // A B C D
    //
    // - DEVE: procurar por email e falhar, fazendo fallback pro indice
    // - DEVE: aplicar o modulo no indice, resultando em 0
    // - NAO DEVE: filtrar o indice atual 0
    //
    // Depois: idx=0, email=A
    // |
    // v
    // 0 1 2 _
    // A B C _
    //
    //
    //
    // SITUACAO: CORRETOR NOVO
    // E se um corretor C entrar antes do D?
    //
    // Antes:
    //     |
    //     v
    // 0 1 2 3
    // A B D E
    //
    // Depois:
    //     |
    //     v
    // 0 1 2 3 4
    // A B C D E
    //
    // Vai buscar pelo email D, atualizando o indice para 3
    //
    //       |
    //       v
    // 0 1 2 3 4
    // A B C D E
    //
    // de resto eh igual, com a desvantagem que o corretor novo por entrar antes do D, vai demorar pra receber leads

    const microapp = this.options.microapp;
    this.motivoEscolha = undefined;

    let atendentes: RoletaAtendente[] = this.options.atendentes ||
      await microapp.infosRobo.get({
        chave: this.chave_atendentes(),
      });

    await microapp.infosRobo.set({
      chave: this.chave_atendentes(),
      conteudo: atendentes,
    });

    if (atendentes.length === 0) {
      await microapp.logger.debug({
        msg: {
          "Roleta":
            `Tentou girar a roleta mas não há nenhum atendente configurado nesta roleta (${this.options.id_roleta})`,
        },
      });
      return null;
    }

    if (this.options.ordenacao_por_recencia) {
      return await this.girarPorRecencia(atendentes);
    }

    if (atendentes.length === 1) {
      this.motivoEscolha = "only_one";
      return atendentes[0];
    }

    let idx = 0;

    const emailAtual = await microapp.infosRobo.get({
      chave: this.chave_email(),
    });

    const emailAtualIdx = atendentes.findIndex((a) =>
      emailAtual && a.email === emailAtual
    );

    if (emailAtualIdx !== -1) {
      // temos certeza q o corretor atual ta na roleta, devemos filtra-lo pra n correr
      // o risco de escolher-lo duas vezes seguidas
      idx = emailAtualIdx;
      atendentes = atendentes.filter((_, i) => i !== idx);
    } else {
      // o corretor deve ter saido do time ou foi removido do chatwoot
      // devemos seguir a partir do indice atual, q vai nos dar o proximo corretor da fila
      idx = await microapp.infosRobo.get({
        chave: this.chave_index(),
      }) ?? 0;
    }

    // garantir que idx ta entre [0, atendentes.length)
    idx = idx % atendentes.length;

    let atendente_elegivel = false;
    let atendente = atendentes[idx];
    const max_tentativas = atendentes.length + 1;

    for (let i = 0; i < max_tentativas; i++) {
      idx = (idx + i) % atendentes.length;
      atendente = atendentes[idx];

      await microapp.infosRobo.set({
        chave: this.chave_index(),
        conteudo: idx,
      });

      await microapp.infosRobo.set({
        chave: this.chave_email(),
        conteudo: atendente.email,
      });

      const atendente_online = await microapp.interface_chatwoot
        .is_agent_online({
          email: atendente.email,
        });

      if (atendente_online || !this.options.somente_atendentes_online) {
        atendente_elegivel = true;

        if (this.options.somente_atendentes_online) {
          this.motivoEscolha = "next_online";
          await microapp.logger.debug({
            msg: {
              "Roleta":
                `Atendente com email ${atendente.email} escolhido por estar online após ${
                  i + 1
                } tentativas.`,
            },
          });
        } else {
          this.motivoEscolha = "next";
          await microapp.logger.debug({
            msg: {
              "Roleta":
                `Atendente com email ${atendente.email} escolhido por ser o próximo da fila. Índice: ${
                  idx + i
                }`,
            },
          });
        }
        break;
      }

      await microapp.logger.debug({
        msg: {
          "Roleta":
            `Atendente com email ${atendente.email} não está online no momento.`,
        },
      });
    }

    if (!atendente_elegivel) {
      await microapp.logger.debug({
        msg: {
          "Roleta":
            `Nenhum atendente elegível após ${max_tentativas} tentativas. Elegendo o próximo da fila.`,
        },
      });
      this.motivoEscolha = "next_fallback";
      return atendente;
    }

    return atendente;
  }

  /** @internal Seleciona por recência e peso entre os atendentes elegíveis. */
  private async girarPorRecencia(
    atendentes: RoletaAtendente[],
  ): Promise<RoletaAtendente> {
    const microapp = this.options.microapp;
    const atendentesOriginais = atendentes;
    const agora = this.agora().getTime();

    if (this.options.priorizar_corretores_online) {
      const agents = await microapp.interface_chatwoot.list_agents();
      const lastPresenceByEmail = new Map(
        agents.map((agent) => [
          agent.email.trim().toLowerCase(),
          agent.last_presence_at,
        ]),
      );
      const janelaMinutos =
        typeof this.options.janela_online_minutos === "number" &&
          Number.isFinite(this.options.janela_online_minutos)
          ? this.options.janela_online_minutos
          : JANELA_ONLINE_PADRAO_MINUTOS;

      if (janelaMinutos > 0) {
        const dentroDaJanela = atendentes.filter((atendente) => {
          const timestamp = parseTimestampComFuso(
            lastPresenceByEmail.get(atendente.email.trim().toLowerCase()),
          );
          if (timestamp === null) {
            return false;
          }
          return (agora - timestamp) / 1000 / 60 <= janelaMinutos;
        });

        if (dentroDaJanela.length > 0) {
          atendentes = dentroDaJanela;
        }
      }
    }

    const historico = await microapp.infosConta.get({
      chave: this.chave_historico_atendentes(),
    });
    const historicoAtendentes: RoletaHistoricoAtendente[] = Array.isArray(
        historico,
      )
      ? historico
      : [];
    const tempoSemLeadPorEmail: Record<string, number> = {};

    for (const atendente of atendentes) {
      tempoSemLeadPorEmail[atendente.email] = Number.NaN;
    }

    for (const item of historicoAtendentes) {
      if (!(item?.atendente_email in tempoSemLeadPorEmail)) {
        continue;
      }

      const timestamp = parseTimestampComFuso(item.timestamp);
      if (timestamp === null) {
        continue;
      }

      const tempoSemLead = (agora - timestamp) / 1000;
      if (
        Number.isNaN(tempoSemLeadPorEmail[item.atendente_email]) ||
        tempoSemLead < tempoSemLeadPorEmail[item.atendente_email]
      ) {
        tempoSemLeadPorEmail[item.atendente_email] = tempoSemLead;
      }
    }

    const maiorTempoSemLead = Math.max(
      0,
      ...Object.values(tempoSemLeadPorEmail).filter((tempo) =>
        !Number.isNaN(tempo)
      ),
    );
    const tempoSemLeadPadrao = Math.max(
      TEMPO_SEM_LEAD_PADRAO_SEGUNDOS,
      maiorTempoSemLead + 1,
    );

    let atendenteEscolhido = atendentes[0];
    let maiorScore = this.scoreAtendente(
      atendenteEscolhido.email,
      Number.isNaN(tempoSemLeadPorEmail[atendenteEscolhido.email])
        ? tempoSemLeadPadrao
        : tempoSemLeadPorEmail[atendenteEscolhido.email],
    );

    for (const atendente of atendentes.slice(1)) {
      const score = this.scoreAtendente(
        atendente.email,
        Number.isNaN(tempoSemLeadPorEmail[atendente.email])
          ? tempoSemLeadPadrao
          : tempoSemLeadPorEmail[atendente.email],
      );
      if (score > maiorScore) {
        atendenteEscolhido = atendente;
        maiorScore = score;
      }
    }

    this.motivoEscolha = atendentes.length < atendentesOriginais.length
      ? "next_online"
      : "next";
    await this.registrarHistoricoAtendente(
      historicoAtendentes,
      atendenteEscolhido,
    );
    return atendenteEscolhido;
  }

  /** @internal Calcula o score de um atendente. */
  private scoreAtendente(email: string, tempoSemLead: number): number {
    return tempoSemLead * this.pesoAtendente(email);
  }

  /** @internal Retorna o peso configurado ou o padrão. */
  private pesoAtendente(email: string): number {
    const peso = this.options.config_atendentes?.[email]?.peso;
    if (typeof peso === "number" && Number.isFinite(peso) && peso >= 0) {
      return peso;
    }
    return 1;
  }

  /** @internal Persiste a última distribuição do atendente. */
  private async registrarHistoricoAtendente(
    historico: RoletaHistoricoAtendente[],
    atendente: RoletaAtendente,
  ): Promise<void> {
    const microapp = this.options.microapp;
    const [, id_user] = await microapp.conversa.ids();
    await microapp.infosConta.set({
      chave: this.chave_historico_atendentes(),
      conteudo: [
        ...historico.filter((item) =>
          item?.atendente_email !== atendente.email
        ),
        {
          atendente_email: atendente.email,
          id_user,
          timestamp: this.agora().toISOString(),
          nome_roleta: this.options.id_roleta,
        },
      ],
    });
  }

  /**
   * Sorteia o próximo atendente e atribui a conversa no Chatwoot.
   * Mantido por compatibilidade — usa girar() internamente.
   */
  async associar_usuario(): Promise<RoletaAtendente | null> {
    const atendente = await this.girar();
    if (!atendente) {
      return null;
    }

    const microapp = this.options.microapp;
    const [, id_user] = await microapp.conversa.ids();

    await microapp.interface_chatwoot.unassign_conversation({
      id_user,
      assignee: true,
      team: true,
    });

    await microapp.interface_chatwoot.send_to_human({
      id_user,
      person_destination: atendente.email,
      assign_to_person_team: true,
    });

    return atendente;
  }
}
