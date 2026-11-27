import { wrapper } from "./decorators.ts";

/** Identificacao publica de uma etapa do fluxo. */
export type Etapa = {
  id: string;
  nome: string;
  nomes_anteriores?: readonly string[];
};

/** Seleciona uma etapa por identidade estável ou pelo nome atual/legado. */
export type SeletorEtapa =
  | { id_etapa: string; nome_etapa?: never }
  | { nome_etapa: string; id_etapa?: never };

/** Permite consultar e alterar a etapa do fluxo atual. */
@wrapper
export class ControladorFluxo {
  /** @internal ID da etapa atual no mock. */
  _etapa_atual: string = "00000000-0000-4000-8000-000000000001";
  /** @internal ID da etapa anterior no mock. */
  _etapa_anterior: string = "00000000-0000-4000-8000-000000000003";
  /** @internal Indica mudanca ainda nao consumida no mock. */
  _mudou_etapa: boolean = false;
  /** @internal Etapas disponiveis no mock. */
  _etapas: Etapa[] = [
    { id: "00000000-0000-4000-8000-000000000001", nome: "Etapa 1" },
    { id: "00000000-0000-4000-8000-000000000002", nome: "Etapa 2" },
    { id: "00000000-0000-4000-8000-000000000003", nome: "Etapa anterior" },
    { id: "00000000-0000-4000-8000-000000000004", nome: "Etapa 3" },
  ];

  /** Verifica se uma etapa existe no fluxo. */
  etapa_existe(p: SeletorEtapa): Promise<boolean> {
    return Promise.resolve(
      Boolean(this._resolverEtapa(p)),
    );
  }

  /** Retorna uma etapa por ID ou nome. */
  get_etapa(p: SeletorEtapa): Promise<Etapa> {
    const etapa = this._resolverEtapa(p);
    if (!etapa) {
      return Promise.reject(new Error("Etapa não encontrada no fluxo."));
    }
    return Promise.resolve(etapa);
  }

  /** Resolve o ID estável a partir do nome atual ou histórico. */
  async get_id_etapa(p: { nome_etapa: string }): Promise<string> {
    return (await this.get_etapa(p)).id;
  }

  /** Resolve o nome atual a partir do ID estável. */
  async get_nome_etapa(p: { id_etapa: string }): Promise<string> {
    return (await this.get_etapa(p)).nome;
  }

  /** Define a etapa atual. */
  set_etapa(
    p: SeletorEtapa & {
      gerar_evento_crm?: boolean;
      gerar_evento_interface?: boolean;
    },
  ): Promise<void> {
    const etapa = this._resolverEtapa(p);
    if (!etapa) {
      return Promise.reject(new Error("Etapa não encontrada no fluxo."));
    }
    console.log(`Fluxo: ${this._etapa_atual} -> ${etapa.id}`);
    this._mudou_etapa = this._etapa_atual !== etapa.id;
    this._etapa_anterior = this._etapa_atual;
    this._etapa_atual = etapa.id;
    return Promise.resolve();
  }

  /** Retorna a etapa atual. */
  get_etapa_atual(): Promise<Etapa> {
    const etapa = this._etapas.find((e) => e.id === this._etapa_atual);
    if (!etapa) {
      return Promise.reject(
        new Error("A etapa atual não existe mais no fluxo."),
      );
    }
    console.log(`Fluxo: etapa atual: ${etapa.nome}`);
    return Promise.resolve(etapa);
  }

  /** Retorna para a etapa anterior. */
  voltar_etapa(_p?: { gerar_evento_crm?: boolean }): Promise<void> {
    console.log(`Fluxo: ${this._etapa_atual} -> ${this._etapa_anterior}`);
    this._mudou_etapa = this._etapa_atual !== this._etapa_anterior;
    this._etapa_atual = this._etapa_anterior;
    return Promise.resolve();
  }

  /** Informa uma vez se houve mudanca de etapa. */
  mudou_etapa(): Promise<boolean> {
    const mudou = this._mudou_etapa;
    this._mudou_etapa = false;
    return Promise.resolve(mudou);
  }

  /** @internal Resolve ID/nome no mock sem criar fallback. */
  private _resolverEtapa(p: SeletorEtapa): Etapa | undefined {
    if ("id_etapa" in p && p.id_etapa !== undefined) {
      return this._etapas.find((etapa) => etapa.id === p.id_etapa);
    }
    const nome = p.nome_etapa;
    return this._etapas.find((etapa) =>
      etapa.nome === nome || etapa.nomes_anteriores?.includes(nome)
    );
  }
}
