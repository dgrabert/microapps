import { wrapper } from "./decorators.ts";

/** Controle contextual do follow-up da conversa atual. */
@wrapper
export class FollowUp {
  /** @internal Quantidade enviada no mock. */
  _enviados: number = 0;
  /** @internal Quantidade total configurada no mock. */
  _total: number = 0;
  /** @internal Estado de agendamento do mock. */
  _agendado: boolean = false;
  /** @internal Estado de abandono usado pelo mock. */
  _abandonou_conversa: boolean = true;
  /** @internal Estado de conclusao usado pelo mock. */
  _conversa_finalizou: boolean = true;
  /** @internal Configuracao de envio usada pelo mock. */
  _enviar_em_conversa_finalizada: boolean = true;

  /** Retorna disponibilidade e ativacao do follow-up. */
  status(): Promise<{ disponivel: boolean; ativo: boolean }> {
    return Promise.resolve({
      disponivel: this._total > 0,
      ativo: this._agendado,
    });
  }

  /** Ativa o follow-up quando existe uma proxima etapa configurada. */
  async ativar(): Promise<{ disponivel: boolean; ativo: boolean }> {
    await this.resetar_fup();
    await this.agendar_proximo_fup({ forcar_agendar: true });
    return await this.status();
  }

  /** Desativa e reinicia o progresso de follow-up. */
  async desativar(): Promise<{ disponivel: boolean; ativo: boolean }> {
    await this.resetar_fup();
    return await this.status();
  }

  /** Retorna quantos follow-ups ja foram enviados. */
  quantidade_fups_enviados(): Promise<number> {
    return Promise.resolve(this._enviados);
  }

  /** Retorna o total de follow-ups configurados. */
  total_fups(): Promise<number> {
    return Promise.resolve(this._total);
  }

  /** Indica se todos os follow-ups foram enviados. */
  enviou_todos(): Promise<boolean> {
    return Promise.resolve(this._enviados >= this._total);
  }

  /** Indica se o usuario abandonou a conversa. */
  abandonou_conversa(): Promise<boolean> {
    return Promise.resolve(this._abandonou_conversa);
  }

  /** Agenda o proximo follow-up quando aplicavel. */
  agendar_proximo_fup(_p?: { forcar_agendar: boolean }): Promise<boolean> {
    if (this._total === 0 || this._enviouTodosSincrono()) {
      return Promise.resolve(false);
    }
    this._agendado = true;
    return Promise.resolve(true);
  }

  /** Registra a conclusao de um follow-up. */
  fup_enviado(): Promise<void> {
    this._enviados++;
    this._agendado = false;
    return Promise.resolve();
  }

  /** Reinicia o progresso e cancela o estado agendado. */
  resetar_fup(): Promise<void> {
    this._enviados = 0;
    this._agendado = false;
    return Promise.resolve();
  }

  /** Indica se a conversa foi finalizada. */
  conversa_finalizou(): Promise<boolean> {
    return Promise.resolve(this._conversa_finalizou);
  }

  /** Indica se o follow-up pode ser enviado apos a finalizacao. */
  enviar_em_conversa_finalizada(): Promise<boolean> {
    return Promise.resolve(this._enviar_em_conversa_finalizada);
  }

  /** @internal Verifica o progresso sem atravessar a bridge. */
  private _enviouTodosSincrono(): boolean {
    return this._enviados >= this._total;
  }
}
