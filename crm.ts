import { wrapper, wrapperMethod } from "./decorators.ts";

/** Negócio retornado pela integração RD Station. */
export type RDDeal = {
  id: string;
  name?: string;
  recurrence_price?: number;
  one_time_price?: number;
  total_price?: number;
  expected_close_date?: string;
  rating?: number;
  status?: string;
  closed_at?: string;
  pipeline_id?: string;
  stage_id?: string;
  owner_id?: string;
  source_id?: string;
  campaign_id?: string;
  lost_reason_id?: string;
  organization_id?: string;
  contact_ids?: string[];
  custom_fields?: Record<string, string>;
  created_at?: string;
  updated_at?: string;
};

/** Contato retornado pela integração RD Station. */
export type RDContact = {
  id: string;
  name?: string;
  job_title?: string;
  phones?: Array<{ phone: string; type?: string }>;
  emails?: Array<{ email: string }>;
  birthday?: string;
  social_profiles?: Array<{ type?: string; username?: string }>;
  organization_id?: string;
  legal_bases?: Array<{ category?: string; type?: string; status?: string }>;
  custom_fields?: Record<string, string>;
  created_at?: string;
  updated_at?: string;
  phone?: string;
  _deal_ia?: RDDeal | null;
};

/** Time e seus usuários na integração RD Station. */
export type RDTeam = {
  id: string | null;
  name: string | null;
  users: Array<{ id: string; email: string | null; name: string | null }>;
};

/** Payload para gravar um negócio no RD Station. */
export type RDDealRequest = {
  data: Omit<RDDeal, "id" | "closed_at" | "created_at" | "updated_at">;
};

/** Recurso identificado e nomeado do RD Station. */
export type RDNamedResource = { id: string | null; name: string | null };
/** Campanha retornada pelo RD Station. */
export type RDCampaign = RDNamedResource & { created_at: string | null };
/** Campo customizado de um negócio no RD Station. */
export type RDCustomField = {
  id: string;
  name: string | null;
  slug: string | null;
};
/** Etapa de um pipeline do RD Station. */
export type RDStage = {
  id: string;
  name: string | null;
  order: number | null;
};

/** Situação de um registro no CV CRM. */
export type CVSituacao = {
  id?: number;
  nome?: string;
};

/** Corretor retornado pelo CV CRM. */
export type CVCorretor = {
  id?: number;
  idcorretor?: number;
  nome?: string;
  email?: string;
};

/** Empreendimento resumido do CV CRM. */
export type CVEmpreendimento = {
  id?: number;
  nome?: string;
};

/** Identificadores e nome de um empreendimento do CV CRM. */
export type CVEmpreendimentoDetalhe = {
  idempreendimento?: string;
  idempreendimento_int?: string;
  referencia_externa?: string;
  nome?: string;
};

/** Interação registrada no CV CRM. */
export type CVInteracao = {
  id?: number;
  descricao?: string;
  data_cad?: string;
};

/** Interação aceita ao salvar um registro no CV CRM. */
export type CVLeadSalvarInteracao = {
  tipo: "W";
  descricao: string;
};

/** Payload aceito para incluir ou alterar um registro no CV CRM. */
export type CVLeadSalvarRequest = {
  acao: "alteracao" | "inclusao";
  permitir_alteracao?: boolean;
  permitir_trocar_atendente?: boolean;
  nome: string;
  telefone: string;
  email: string;
  telefone_alternativo?: string;
  idlead?: number;
  idempreendimento?: number | number[];
  idcorretor?: number;
  email_corretor?: string;
  modulo: "gestor";
  origem: "CH";
  idsituacao?: number;
  lead_utilizar_fila?: boolean;
  utilizar_fila_corretor?: boolean;
  tags: string[];
  interacoes?: CVLeadSalvarInteracao;
  midia?: string;
  campos_adicionais?: Record<string, any>;
  remover_corretor?: boolean;
  remover_imobiliaria?: boolean;
};

/** Registro de usuário retornado pelo CV CRM. */
export type CVLead = {
  idlead: number;
  situacao: CVSituacao;
  nome: string;
  email: string;
  telefone: string;
  data_cad: string;
  documento_tipo: string;
  documento: string | null;
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  bairro: string | null;
  complemento: string | null;
  estado: string | null;
  cidade: string | null;
  profissao: string | null;
  empreendimento: Array<CVEmpreendimento | string>;
  tags: string[];
  corretor?: CVCorretor;
  interacao?: CVInteracao[];
};

type MockCRMFixture =
  | unknown
  | ((params: unknown) => unknown | Promise<unknown>);

/** @internal Armazena respostas determinísticas dos mocks de CRM. */
class CRMFixtureStore {
  /** ID persistido da integração vinculada ao robô. */
  readonly id_integracao: number;
  /** Identificação pública configurada para a integração. */
  readonly identificacao: string | null;
  /** @internal Referência opaca usada pela bridge. */
  readonly __meta__?: { name: string; ref: number };
  /** @internal Fixtures indexadas pelo nome do método. */
  _fixtures: Record<string, MockCRMFixture> = {};

  constructor(metadata?: CRMIntegrationMetadata) {
    this.id_integracao = metadata?.id_integracao ?? 0;
    this.identificacao = metadata?.identificacao ?? null;
    this.__meta__ = metadata?.__meta__;
  }

  /** @internal Obtém uma fixture ou falha explicitamente quando ausente. */
  protected async _fixture<T>(method: string, params?: unknown): Promise<T> {
    if (!Object.hasOwn(this._fixtures, method)) {
      throw new Error(`Fixture de ${method} indisponivel no mock.`);
    }
    const fixture = this._fixtures[method];
    const value = typeof fixture === "function"
      ? await fixture(params)
      : fixture;
    return structuredClone(value) as T;
  }
}

/** @internal Tipo base compartilhado pelos adaptadores de CRM. */
export type { CRMFixtureStore };

/** Metadata pública e referência opaca de uma integração CRM carregada. */
export type CRMIntegrationMetadata = {
  id_integracao: number;
  tipo: "cvcrm" | "email" | "bitrix" | "piperun" | "webhook" | "rdstation";
  identificacao: string | null;
  /** @internal */
  __meta__: { name: string; ref: number };
};

/** Contexto comum de um evento de CRM. */
export type CRMEventParams = {
  id_usuario: string;
  etapa: string;
  interface: string;
};

/** Contexto de um evento de follow-up enviado ao CRM. */
export type CRMFollowUpEventParams = CRMEventParams & { mensagem: string };

/** Operações públicas da integração RD Station CRM. */
export class RDStationCRM extends CRMFixtureStore {
  /** Registra uma mudança de etapa. */
  @wrapperMethod
  ao_mudar_de_etapa(
    p: CRMEventParams & { salvar_relatorio?: boolean },
  ): Promise<void> {
    return this._fixture("ao_mudar_de_etapa", p);
  }

  /** Registra abandono da conversa. */
  @wrapperMethod
  ao_abandonar_conversa(
    p: CRMEventParams & { salvar_relatorio?: boolean },
  ): Promise<void> {
    return this._fixture("ao_abandonar_conversa", p);
  }

  /** Registra finalização da conversa. */
  @wrapperMethod
  ao_finalizar_conversa(
    p: CRMEventParams & { salvar_relatorio?: boolean },
  ): Promise<void> {
    return this._fixture("ao_finalizar_conversa", p);
  }

  /** Registra que o usuário não quer novo contato. */
  @wrapperMethod
  ao_usuario_nao_quer_contato(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_usuario_nao_quer_contato", p);
  }

  /** Registra o envio de follow-up. */
  @wrapperMethod
  ao_enviar_follow_up(
    p: CRMFollowUpEventParams & { salvar_relatorio?: boolean },
  ): Promise<void> {
    return this._fixture("ao_enviar_follow_up", p);
  }

  /** Executa uma requisição autenticada na API da integração. */
  @wrapperMethod
  api_request(p: {
    path: string;
    method: string;
    data?: Record<string, unknown> | null;
    query_params?: Record<string, unknown>;
  }): Promise<unknown> {
    return this._fixture("api_request", p);
  }

  /** Busca o contato associado ao usuário. */
  @wrapperMethod
  find_contact(p: {
    id_user: string;
  }): Promise<RDContact | null> {
    return this._fixture("find_contact", p);
  }

  /** Cria o contato associado ao usuário. */
  @wrapperMethod
  create_contact(p: {
    id_user: string;
  }): Promise<RDContact> {
    return this._fixture("create_contact", p);
  }

  /** Busca o negócio de IA associado ao contato. */
  @wrapperMethod
  find_ai_deal(p: {
    contact_id: string;
  }): Promise<RDDeal | null> {
    return this._fixture("find_ai_deal", p);
  }

  /** Cria um negócio de IA para o contato. */
  @wrapperMethod
  create_ai_deal(p: {
    id_user: string;
    contact_id: string;
    owner_id: string;
    pipeline_id?: string;
    stage_id?: string;
  }): Promise<RDDeal> {
    return this._fixture("create_ai_deal", p);
  }

  /** Inclui ou atualiza um negócio. */
  @wrapperMethod
  save_deal(p: {
    id_contato: string;
    id_deal: string | null;
    data: RDDealRequest;
  }): Promise<RDDeal | null> {
    return this._fixture("save_deal", p);
  }

  /** Retorna o negócio de IA associado ao contato. */
  @wrapperMethod
  get_ai_deal_from_contact(p: { contact_id: string }): Promise<RDDeal | null> {
    return this._fixture("get_ai_deal_from_contact", p);
  }

  /** Busca um contato por telefone, e-mail ou usuário. */
  @wrapperMethod
  get_contact(p: {
    phone: string | null;
    email: string | null;
    id_user: string;
  }): Promise<RDContact | null> {
    return this._fixture("get_contact", p);
  }

  /** Busca um negócio por uma das identidades aceitas. */
  @wrapperMethod
  get_deal(p: {
    deal_id: string | null;
    contact_id: string | null;
    organization_id: string | null;
  }): Promise<RDDeal | null> {
    return this._fixture("get_deal", p);
  }

  /** Busca um pipeline pelo nome. */
  @wrapperMethod
  get_pipeline_by_name(p: {
    name: string;
  }): Promise<{ id: string; name: string } | null> {
    return this._fixture("get_pipeline_by_name", p);
  }

  /** Lista as etapas de um pipeline. */
  @wrapperMethod
  get_stages_by_pipeline_id(p: {
    pipeline_id: string;
  }): Promise<RDStage[]> {
    return this._fixture("get_stages_by_pipeline_id", p);
  }

  /** Busca um usuário da integração pelo e-mail. */
  @wrapperMethod
  get_user_by_email(p: {
    email: string;
  }): Promise<
    { id: string; email: string | null; name: string | null } | null
  > {
    return this._fixture("get_user_by_email", p);
  }

  /** Busca um campo customizado pelo nome. */
  @wrapperMethod
  get_custom_field_by_name(p: {
    name: string;
    entity?: string;
  }): Promise<
    { id: string; name: string | null; slug: string | null } | null
  > {
    return this._fixture("get_custom_field_by_name", p);
  }

  /** Lista os times disponíveis. */
  @wrapperMethod
  list_teams(): Promise<RDTeam[]> {
    return this._fixture("list_teams");
  }

  /** Lista as origens disponíveis. */
  @wrapperMethod
  list_sources(): Promise<RDNamedResource[]> {
    return this._fixture("list_sources");
  }

  /** Lista as campanhas disponíveis. */
  @wrapperMethod
  list_campaigns(): Promise<RDCampaign[]> {
    return this._fixture("list_campaigns");
  }

  /** Busca campanhas pelo nome. */
  @wrapperMethod
  get_campaigns_by_name(p: { name: string }): Promise<RDCampaign[]> {
    return this._fixture("get_campaigns_by_name", p);
  }

  /** Cria uma campanha. */
  @wrapperMethod
  create_campaign(
    p: { name: string },
  ): Promise<Record<string, unknown> | null> {
    return this._fixture("create_campaign", p);
  }

  /** Lista os produtos disponíveis. */
  @wrapperMethod
  list_products(): Promise<RDNamedResource[]> {
    return this._fixture("list_products");
  }

  /** Associa um produto a um negócio. */
  @wrapperMethod
  add_product_to_deal(p: {
    deal_id: string;
    product_id: string;
    price?: number;
    quantity?: number;
  }): Promise<Record<string, unknown> | null> {
    return this._fixture("add_product_to_deal", p);
  }

  /** Lista campos customizados de negócios. */
  @wrapperMethod
  list_deal_custom_fields(): Promise<RDCustomField[]> {
    return this._fixture("list_deal_custom_fields");
  }
}

/** Operações públicas da integração CV CRM. */
export class CVCRM extends CRMFixtureStore {
  /** Registra uma mudança de etapa. */
  @wrapperMethod
  ao_mudar_de_etapa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_mudar_de_etapa", p);
  }

  /** Registra abandono da conversa. */
  @wrapperMethod
  ao_abandonar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_abandonar_conversa", p);
  }

  /** Registra finalização da conversa. */
  @wrapperMethod
  ao_finalizar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_finalizar_conversa", p);
  }

  /** Registra que o usuário não quer novo contato. */
  @wrapperMethod
  ao_usuario_nao_quer_contato(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_usuario_nao_quer_contato", p);
  }

  /** Registra o envio de follow-up. */
  @wrapperMethod
  ao_enviar_follow_up(p: CRMFollowUpEventParams): Promise<void> {
    return this._fixture("ao_enviar_follow_up", p);
  }

  /** Executa uma requisição autenticada na API da integração. */
  @wrapperMethod
  api_request(_p: {
    path: string;
    method: string;
    data?: Record<string, unknown> | null;
    query_params?: Record<string, unknown>;
  }): Promise<unknown> {
    return this._fixture("api_request", _p);
  }

  /** Busca um registro pelo identificador. */
  @wrapperMethod
  get_lead_by_id(p: { idlead: string }): Promise<CVLead | null> {
    return this._fixture("get_lead_by_id", p);
  }

  /** Consulta o registro associado ao usuário. */
  @wrapperMethod
  consultar_lead(
    p: { id_usuario: string },
  ): Promise<[Record<string, string> | null, CVLead | null]> {
    return this._fixture("consultar_lead", p);
  }

  /** Inclui ou atualiza o registro associado ao usuário. */
  @wrapperMethod
  salvar_lead(p: {
    id_usuario: string;
    json_body: CVLeadSalvarRequest;
    eh_criacao?: boolean;
  }): Promise<void> {
    return this._fixture("salvar_lead", p);
  }

  /** Busca um corretor pelo identificador. */
  @wrapperMethod
  get_corretor_by_id(p: { id_corretor: string }): Promise<CVCorretor | null> {
    return this._fixture("get_corretor_by_id", p);
  }

  /** Busca um empreendimento pelo identificador. */
  @wrapperMethod
  get_empreendimento_by_id(
    p: { id_empreendimento: string },
  ): Promise<CVEmpreendimentoDetalhe | null> {
    return this._fixture("get_empreendimento_by_id", p);
  }

  /** Lista as situações disponíveis. */
  @wrapperMethod
  list_situacoes(): Promise<CVSituacao[]> {
    return this._fixture("list_situacoes");
  }
}

/** Eventos e consulta contextual da integração de CRM por e-mail. */
@wrapper
export class EmailCRM extends CRMFixtureStore {
  /** Registra uma mudança de etapa. */
  ao_mudar_de_etapa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_mudar_de_etapa", p);
  }

  /** Registra abandono da conversa. */
  ao_abandonar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_abandonar_conversa", p);
  }

  /** Registra finalização da conversa. */
  ao_finalizar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_finalizar_conversa", p);
  }

  /** Registra que o usuário não quer novo contato. */
  ao_usuario_nao_quer_contato(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_usuario_nao_quer_contato", p);
  }

  /** Registra o envio de follow-up. */
  ao_enviar_follow_up(p: CRMFollowUpEventParams): Promise<void> {
    return this._fixture("ao_enviar_follow_up", p);
  }

  /** Consulta o registro associado ao usuário. */
  consultar_lead(
    p: { id_usuario: string },
  ): Promise<Record<string, string> | null> {
    return this._fixture("consultar_lead", p);
  }
}

/** Eventos e consulta contextual da integração Bitrix CRM. */
@wrapper
export class BitrixCRM extends CRMFixtureStore {
  /** Registra uma mudança de etapa. */
  ao_mudar_de_etapa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_mudar_de_etapa", p);
  }

  /** Registra abandono da conversa. */
  ao_abandonar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_abandonar_conversa", p);
  }

  /** Registra finalização da conversa. */
  ao_finalizar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_finalizar_conversa", p);
  }

  /** Registra que o usuário não quer novo contato. */
  ao_usuario_nao_quer_contato(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_usuario_nao_quer_contato", p);
  }

  /** Registra o envio de follow-up. */
  ao_enviar_follow_up(p: CRMFollowUpEventParams): Promise<void> {
    return this._fixture("ao_enviar_follow_up", p);
  }

  /** Consulta o registro associado ao usuário. */
  consultar_lead(
    p: { id_usuario: string },
  ): Promise<Record<string, string> | null> {
    return this._fixture("consultar_lead", p);
  }
}

/** Eventos e consultas contextuais da integração Piperun CRM. */
@wrapper
export class PiperunCRM extends CRMFixtureStore {
  /** Registra uma mudança de etapa. */
  ao_mudar_de_etapa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_mudar_de_etapa", p);
  }

  /** Registra abandono da conversa. */
  ao_abandonar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_abandonar_conversa", p);
  }

  /** Registra finalização da conversa. */
  ao_finalizar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_finalizar_conversa", p);
  }

  /** Registra que o usuário não quer novo contato. */
  ao_usuario_nao_quer_contato(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_usuario_nao_quer_contato", p);
  }

  /** Registra o envio de follow-up. */
  ao_enviar_follow_up(p: CRMFollowUpEventParams): Promise<void> {
    return this._fixture("ao_enviar_follow_up", p);
  }

  /** Consulta uma empresa por nome ou CNPJ. */
  consultar_empresa(p: {
    id_usuario: string;
    nome_empresa: string | null;
    cnpj: string | null;
  }): Promise<[Record<string, string> | null, Record<string, unknown> | null]> {
    return this._fixture("consultar_empresa", p);
  }

  /** Consulta a pessoa associada ao usuário. */
  consultar_pessoa(p: {
    id_usuario: string;
  }): Promise<[Record<string, string> | null, Record<string, unknown> | null]> {
    return this._fixture("consultar_pessoa", p);
  }

  /** Consulta o registro associado ao usuário. */
  consultar_lead(p: {
    id_usuario: string;
  }): Promise<[Record<string, string> | null, Record<string, unknown> | null]> {
    return this._fixture("consultar_lead", p);
  }
}

/** Eventos e consulta contextual de uma integração CRM por webhook. */
@wrapper
export class WebhookCRM extends CRMFixtureStore {
  /** Registra uma mudança de etapa. */
  ao_mudar_de_etapa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_mudar_de_etapa", p);
  }

  /** Registra abandono da conversa. */
  ao_abandonar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_abandonar_conversa", p);
  }

  /** Registra finalização da conversa. */
  ao_finalizar_conversa(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_finalizar_conversa", p);
  }

  /** Registra que o usuário não quer novo contato. */
  ao_usuario_nao_quer_contato(p: CRMEventParams): Promise<void> {
    return this._fixture("ao_usuario_nao_quer_contato", p);
  }

  /** Registra o envio de follow-up. */
  ao_enviar_follow_up(p: CRMFollowUpEventParams): Promise<void> {
    return this._fixture("ao_enviar_follow_up", p);
  }

  /** Consulta o registro associado ao usuário. */
  consultar_lead(p: {
    id_usuario: string;
  }): Promise<
    | Record<string, string>
    | null
    | [Record<string, string> | null, unknown]
  > {
    return this._fixture("consultar_lead", p);
  }
}

/** Agrupa as integrações CRM configuradas para o Microapp. */
export class CRM {
  /** Integrações CV CRM vinculadas, na ordem configurada no fluxo. */
  cvcrm: CVCRM[] = [];
  /** Integrações de CRM por e-mail vinculadas. */
  email: EmailCRM[] = [];
  /** Integrações Bitrix CRM vinculadas. */
  bitrix: BitrixCRM[] = [];
  /** Integrações Piperun CRM vinculadas. */
  piperun: PiperunCRM[] = [];
  /** Integrações de CRM por webhook vinculadas. */
  webhook: WebhookCRM[] = [];
  /** Integrações RD Station CRM vinculadas. */
  rdstation: RDStationCRM[] = [];

  /** @internal Hidrata as coleções com referências validadas pelo runtime. */
  __hydrate__(integrations: unknown): void {
    if (!Array.isArray(integrations)) {
      throw new TypeError("Integrações CRM devem formar uma lista.");
    }
    this.cvcrm = [];
    this.email = [];
    this.bitrix = [];
    this.piperun = [];
    this.webhook = [];
    this.rdstation = [];
    for (const raw of integrations) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new TypeError("Metadata de integração CRM inválida.");
      }
      const metadata = raw as CRMIntegrationMetadata;
      if (
        !Number.isSafeInteger(metadata.id_integracao) ||
        metadata.id_integracao <= 0 ||
        (metadata.identificacao !== null &&
          typeof metadata.identificacao !== "string") ||
        !metadata.__meta__ || typeof metadata.__meta__.name !== "string" ||
        !Number.isSafeInteger(metadata.__meta__.ref) ||
        metadata.__meta__.ref <= 0
      ) {
        throw new TypeError("Metadata de integração CRM inválida.");
      }
      switch (metadata.tipo) {
        case "cvcrm":
          this.cvcrm.push(new CVCRM(metadata));
          break;
        case "email":
          this.email.push(new EmailCRM(metadata));
          break;
        case "bitrix":
          this.bitrix.push(new BitrixCRM(metadata));
          break;
        case "piperun":
          this.piperun.push(new PiperunCRM(metadata));
          break;
        case "webhook":
          this.webhook.push(new WebhookCRM(metadata));
          break;
        case "rdstation":
          this.rdstation.push(new RDStationCRM(metadata));
          break;
        default:
          throw new TypeError("Tipo de integração CRM inválido.");
      }
    }
  }
}
