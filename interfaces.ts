import { wrapper } from "./decorators.ts";
import type { Conversa } from "./mensagens.ts";

const MOCK_FIXTURE_UNSET = Symbol("mock_fixture_unset");
/** @internal Marcador tipado para fixtures ainda não configuradas. */
export type MockFixtureUnset = typeof MOCK_FIXTURE_UNSET;

/** Componente de um template de mensagem. */
export type TemplateComponent = {
  type: "header" | "body" | "footer" | "buttons";
  text?: string;
  parameters: {
    type: "text" | "image" | "currency" | "date_time";
    parameter_name?: string;
    text?: string;
  }[];
};

/** Template pronto para envio por uma interface compatível. */
export class TemplateMessage {
  /** Cria uma mensagem de template. */
  constructor(
    public nome: string,
    public components?: TemplateComponent[],
    public categoria?: string,
    public lingua: "en_US" | "pt_BR" | "pt_PT" = "pt_BR",
    public status: "aprovado" | "recusado" = "aprovado",
  ) {}
}

/** Conteúdo textual ou multimídia de uma mensagem. */
export class MessageContent {
  /** Cria o conteúdo serializável de uma mensagem. */
  constructor(
    public texto?: string | null,
    public midia?: string | null,
    public audio?: string | null,
    public tool_calls?: object[] | null,
  ) {}
}

/** Mensagem pronta para envio por uma interface. */
export class Message {
  /** Cria uma mensagem com conteúdo e metadados opcionais. */
  constructor(
    public conteudo: MessageContent,
    public origem?: "robo" | "humano" | "cliente" | "tool" | null,
    public tipo?:
      | "padrao"
      | "debug"
      | "aviso"
      | "template"
      | "instrucao"
      | "FollowUp"
      | null,
    public modelo?: string | null,
    public timestamp?: string | null,
  ) {}
}

/** Resultado de entrega da interface direta de WhatsApp. */
export type WhatsappNoDeliveryResult = {
  status: "sent" | "pending" | "not_applicable";
  message_ids: string[];
};

/** Operações e identificação da interface ativa. */
@wrapper
export class ControladorInterface {
  /** @internal Times configurados no mock. */
  _teamsFixture: Team[] | MockFixtureUnset = MOCK_FIXTURE_UNSET;
  /** @internal Resultado configurado para atribuição no mock. */
  _assignTeamResult: boolean | MockFixtureUnset = MOCK_FIXTURE_UNSET;

  /** Retorna o tipo da interface ativa. */
  get_interface_nome(): Promise<
    | "whatsapp"
    | "site"
    | "bitrix"
    | "generico"
    | "chatwoot"
    | "telegram"
    | "whatsapp_no"
  > {
    return Promise.resolve("generico");
  }

  /** Indica se o envio exige template após a janela da interface. */
  need_template_after_one_day(_params: { id_user: string }): Promise<boolean> {
    return Promise.resolve(false);
  }

  /** Lista os times disponíveis na interface. */
  get_teams(): Promise<Team[]> {
    if (this._teamsFixture === MOCK_FIXTURE_UNSET) {
      return Promise.reject(
        new Error("Fixture de get_teams indisponivel no mock."),
      );
    }
    return Promise.resolve(this._teamsFixture);
  }

  /** Atribui a conversa de um usuário a um time. */
  assign_team(_params: { id_user: string; id_team: string }): Promise<boolean> {
    if (this._assignTeamResult === MOCK_FIXTURE_UNSET) {
      return Promise.reject(
        new Error("Fixture de assign_team indisponivel no mock."),
      );
    }
    return Promise.resolve(this._assignTeamResult);
  }
}

/** Base compartilhada pelas interfaces que enviam mensagens. */
@wrapper
class ChatInterface<MessageResult = void> {
  /** @internal Envios por usuário registrados pelo mock. */
  mensagens_enviadas: Array<{ conversa: Conversa; id_user: string }> = [];
  /** @internal Envios por telefone registrados pelo mock. */
  mensagens_enviadas_numero: Array<
    { mensagem: Message; phone_number: string }
  > = [];

  /** @internal Prefixo de identidade usado pelo mock. */
  protected idUserPrefix = "whatsapp_";
  /** @internal Resultado de envio configurado no mock. */
  _sendMessageResult: MessageResult | MockFixtureUnset = MOCK_FIXTURE_UNSET;
  /** @internal Resultado de envio por número configurado no mock. */
  _sendMessageNumberResult: null | MockFixtureUnset = MOCK_FIXTURE_UNSET;

  /** Resolve o identificador de usuário a partir de um telefone. */
  get_id_user_from_number(
    p: { phone_number: string },
  ): Promise<string | null> {
    const phoneNumber = this._normalizePhoneNumber(p.phone_number);
    return Promise.resolve(
      phoneNumber === null ? null : `${this.idUserPrefix}${phoneNumber}`,
    );
  }

  /** Envia a conversa montada para um usuário. */
  send_message(p: {
    conversa: Conversa;
    id_user: string;
  }): Promise<MessageResult> {
    console.log(
      `Simulando envio de mensagem para ${p.id_user}`,
    );
    if (this._sendMessageResult === MOCK_FIXTURE_UNSET) {
      return Promise.reject(
        new Error("Fixture de send_message indisponivel no mock."),
      );
    }
    this.mensagens_enviadas.push(p);
    return Promise.resolve(this._sendMessageResult as MessageResult);
  }

  /** Envia uma mensagem diretamente para um número. */
  async send_message_number(
    p: { mensagem: Message; phone_number: string },
  ): Promise<null> {
    console.log(
      `Simulando envio de mensagem para ${p.phone_number}: ${p.mensagem}`,
    );
    if (
      await this.get_id_user_from_number({ phone_number: p.phone_number }) ===
        null
    ) {
      throw new Error("Nao foi possivel extrair id_user do telefone.");
    }
    if (this._sendMessageNumberResult === MOCK_FIXTURE_UNSET) {
      throw new Error("Fixture de send_message_number indisponivel no mock.");
    }
    this.mensagens_enviadas_numero.push(p);
    return this._sendMessageNumberResult;
  }

  /** @internal Normaliza telefones nacionais e internacionais. */
  private _normalizePhoneNumber(value: string): string | null {
    let number = value.replace(/[^\d+]/g, "");
    const internationalPrefix = number.startsWith("00");
    if (internationalPrefix) number = number.slice(2);

    if (
      number.startsWith("+55") || number.startsWith("55") ||
      number.startsWith("0")
    ) {
      const local = number.startsWith("+55")
        ? number.slice(3)
        : number.startsWith("55")
        ? number.slice(2)
        : number.slice(1);
      return this._normalizeBrazilian(local);
    }
    if (number.startsWith("+")) {
      return this._normalizeInternational(number.slice(1));
    }
    if (
      !internationalPrefix &&
      (number.length === 10 || number.length === 11) &&
      VALID_BRAZILIAN_AREA_CODES.has(number.slice(0, 2))
    ) {
      return this._normalizeBrazilian(number);
    }
    return this._normalizeInternational(number);
  }

  /** @internal Normaliza um telefone brasileiro. */
  private _normalizeBrazilian(number: string): string | null {
    if (
      (number.length !== 10 && number.length !== 11) ||
      !VALID_BRAZILIAN_AREA_CODES.has(number.slice(0, 2))
    ) return null;
    if (number.length === 10 && /[89]/.test(number[2])) {
      number = `${number.slice(0, 2)}9${number.slice(2)}`;
    }
    return `55${number}`;
  }

  /** @internal Normaliza um telefone internacional. */
  private _normalizeInternational(number: string): string | null {
    if (!/^\d{11,}$/.test(number) || number.startsWith("0")) return null;
    return `+${number}`;
  }
}

/** @internal Base tipada compartilhada pelas interfaces de conversa. */
export type { ChatInterface };

const VALID_BRAZILIAN_AREA_CODES = new Set([
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "21",
  "22",
  "24",
  "27",
  "28",
  "31",
  "32",
  "33",
  "34",
  "35",
  "37",
  "38",
  "41",
  "42",
  "43",
  "44",
  "45",
  "46",
  "47",
  "48",
  "49",
  "51",
  "53",
  "54",
  "55",
  "61",
  "62",
  "63",
  "64",
  "65",
  "66",
  "67",
  "68",
  "69",
  "71",
  "73",
  "74",
  "75",
  "77",
  "79",
  "81",
  "82",
  "83",
  "84",
  "85",
  "86",
  "87",
  "88",
  "89",
  "91",
  "92",
  "93",
  "94",
  "95",
  "96",
  "97",
  "98",
  "99",
]);

/** Interface oficial de WhatsApp. */
@wrapper
export class WhatsappInterface extends ChatInterface {
  /** @internal Prefixo de identidade usado pelo mock. */
  protected override idUserPrefix = "";
  /** @internal Resultado de template configurado no mock. */
  _sendTemplateResult: boolean | MockFixtureUnset = MOCK_FIXTURE_UNSET;
  /** @internal Resultado de template por número configurado no mock. */
  _sendTemplateNumberResult: null | MockFixtureUnset = MOCK_FIXTURE_UNSET;
  /** @internal Templates por usuário registrados pelo mock. */
  templates_enviados: Array<{ template: TemplateMessage; id_user: string }> =
    [];
  /** @internal Templates por telefone registrados pelo mock. */
  templates_enviados_numero: Array<
    { template: TemplateMessage; phone_number: string }
  > = [];

  /** Envia um template para um usuário. */
  send_template(p: {
    template: TemplateMessage;
    id_user: string;
  }): Promise<boolean> {
    console.log(
      `Simulando envio de template via whatsapp: template_or_text=${
        JSON.stringify(p.template)
      } - id_user=${p.id_user}`,
    );
    if (this._sendTemplateResult === MOCK_FIXTURE_UNSET) {
      return Promise.reject(
        new Error("Fixture de send_template indisponivel no mock."),
      );
    }
    this.templates_enviados.push(p);
    return Promise.resolve(this._sendTemplateResult as boolean);
  }

  /** Envia um template diretamente para um número. */
  async send_template_number(p: {
    template: TemplateMessage;
    phone_number: string;
  }): Promise<null> {
    console.log(
      `Simulando envio de template via chatwoot: template_or_text=${
        JSON.stringify(p.template)
      } - numero=${p.phone_number}`,
    );
    if (
      await this.get_id_user_from_number({ phone_number: p.phone_number }) ===
        null
    ) {
      throw new Error("Nao foi possivel extrair id_user do telefone.");
    }
    if (this._sendTemplateNumberResult === MOCK_FIXTURE_UNSET) {
      throw new Error("Fixture de send_template_number indisponivel no mock.");
    }
    this.templates_enviados_numero.push(p);
    return this._sendTemplateNumberResult;
  }
}

/** Interface de livechat da conversa atual. */
@wrapper
export class LivechatInterface {
}

/** Interface de Telegram da conversa atual. */
@wrapper
export class TelegramInterface extends ChatInterface {
  /** @internal Prefixo de identidade usado pelo mock. */
  protected override idUserPrefix = "telegram_";
}

/** Interface direta `whatsapp_no` da conversa atual. */
@wrapper
export class WhatsappNoInterface
  extends ChatInterface<WhatsappNoDeliveryResult> {
  /** @internal Prefixo de identidade usado pelo mock. */
  protected override idUserPrefix = "";
  /** @internal Envios registrados pelo mock com referência de resposta. */
  mensagens_enviadas_whatsapp_no: Array<{
    conversa: Conversa;
    id_user: string;
    reply_to_message_id?: string;
  }> = [];
  /** @internal Templates registrados pelo mock. */
  templates_enviados: Array<{ template: TemplateMessage; id_user: string }> =
    [];

  /** Resolve o identificador direto sem o sinal de prefixo internacional. */
  override async get_id_user_from_number(
    p: { phone_number: string },
  ): Promise<string | null> {
    const idUser = await super.get_id_user_from_number(p);
    return idUser?.replace(/^\+/, "") ?? null;
  }

  /** Envia a conversa e retorna o estado de entrega. */
  override send_message(p: {
    conversa: Conversa;
    id_user: string;
    reply_to_message_id?: string;
  }): Promise<WhatsappNoDeliveryResult> {
    if (this._sendMessageResult === MOCK_FIXTURE_UNSET) {
      return Promise.reject(
        new Error("Fixture de send_message indisponivel no mock."),
      );
    }
    this.mensagens_enviadas_whatsapp_no.push(p);
    return Promise.resolve(this._sendMessageResult as WhatsappNoDeliveryResult);
  }

  /** Envia um template e retorna o estado de entrega. */
  send_template(p: {
    template: TemplateMessage;
    id_user: string;
  }): Promise<WhatsappNoDeliveryResult> {
    if (this._sendTemplateResult === MOCK_FIXTURE_UNSET) {
      return Promise.reject(
        new Error("Fixture de send_template indisponivel no mock."),
      );
    }
    this.templates_enviados.push(p);
    return Promise.resolve(
      this._sendTemplateResult as WhatsappNoDeliveryResult,
    );
  }

  /** @internal Resultado de template configurado no mock. */
  _sendTemplateResult: WhatsappNoDeliveryResult | MockFixtureUnset =
    MOCK_FIXTURE_UNSET;
}

/** Time disponível no Chatwoot. */
export type Team = {
  id: number;
  name: string;
  description: string;
  allow_auto_assign: boolean;
  account_id: number;
  is_member: boolean;
};

/** Integrante de um time do Chatwoot. */
export type TeamMember = {
  id: number;
  account_id: number;
  availability_status: string;
  auto_offline: boolean;
  confirmed: boolean;
  email: string;
  available_name: string;
  name: string;
  role: string;
  thumbnail: string;
};

/** Informações públicas de um agente do Chatwoot. */
export type AgentInfo = {
  id: number;
  account_id: number;
  availability_status: "online" | "offline";
  auto_offline: boolean;
  last_presence_at: string | null;
  confirmed: boolean;
  email: string;
  available_name: string;
  name: string;
  role: string;
  thumbnail: string;
};

/** Projeção resumida do responsável por uma conversa. */
export type ChatWootAssignee = Partial<AgentInfo> & {
  id?: number;
  name?: string;
  availability_status?: "online" | "offline";
};

/** Metadados públicos de atribuição de uma conversa. */
export type ConversationMeta = {
  assignee?: ChatWootAssignee;
};

/** Informações públicas de uma conversa do Chatwoot. */
export type ConversationInfo = {
  meta: ConversationMeta;
  id: number;
  inbox_id: number;
  status: string;
  snoozed_until?: number | null;
  labels?: string[];
};

/** Estados de conversa aceitos pelo Chatwoot. */
export type ChatWootConversationStatus =
  | "open"
  | "resolved"
  | "pending"
  | "snoozed";

/** Alvo exclusivo por usuário ou por conversa. */
export type ChatWootConversationTarget =
  | { id_user: string; conversation_id?: never }
  | { id_user?: never; conversation_id: number };

/** Destino exclusivo por nome ou e-mail de agente. */
export type ChatWootAgentDestination =
  | { person_destination: string; email?: never }
  | { person_destination?: never; email: string };

/** Resumo de conversa retornado em listagens do usuário. */
export type ChatWootConversationSummary = {
  id: number;
  inbox_id: number;
  status: ChatWootConversationStatus | string;
  snoozed_until?: number | null;
};

/** Operações da interface Chatwoot no contexto atual. */
@wrapper
export class ChatWootInterface extends ChatInterface {
  /** @internal Prefixo de identidade usado pelo mock. */
  protected override idUserPrefix = "chatwoot_";
  /** @internal Resultado de atualização de contato configurado no mock. */
  _updateContactNameResult: boolean | MockFixtureUnset = MOCK_FIXTURE_UNSET;
  /** @internal Resultado de template configurado no mock. */
  _sendTemplateResult: null | MockFixtureUnset = MOCK_FIXTURE_UNSET;
  /** @internal Resultado de template por número configurado no mock. */
  _sendTemplateNumberResult: null | MockFixtureUnset = MOCK_FIXTURE_UNSET;
  /** @internal Agentes disponíveis no mock. */
  agents: AgentInfo[] = [];
  /** @internal Times disponíveis no mock. */
  teams: Team[] = [];
  /** @internal Integrantes por time no mock. */
  team_members: Record<number, TeamMember[]> = {};
  /** @internal Templates por usuário registrados pelo mock. */
  templates_enviados: Array<
    { template: TemplateMessage; id_user: string; inbox_id?: number }
  > = [];
  /** @internal Templates por telefone registrados pelo mock. */
  templates_enviados_numero: Array<
    { template: TemplateMessage; phone_number: string; inbox_id?: number }
  > = [];
  /** @internal Notas privadas registradas pelo mock. */
  notas_privadas: Array<ChatWootConversationTarget & { content: string }> = [];
  /** @internal Conversa usada como fixture pelo mock. */
  conversation_info: ConversationInfo = {
    meta: {},
    id: 1,
    inbox_id: 1,
    labels: [],
    snoozed_until: null,
    status: "open",
  };

  /** Retorna o responsável atual da conversa. */
  get_atendente(
    p: ChatWootConversationTarget,
  ): Promise<ChatWootAssignee | null> {
    this._validateConversationTarget(p);
    console.log(`simulando get_atendente: ${JSON.stringify(p)}`);
    return Promise.resolve(this.conversation_info.meta.assignee ?? null);
  }

  /** Indica se o responsável atual está online. */
  is_atendente_online(p: { id_user: string }): Promise<boolean> {
    console.log(`simulando is_atendente_online: ${JSON.stringify(p)}`);
    const email = this.conversation_info.meta.assignee?.email;
    if (!email) {
      return Promise.resolve(false);
    }
    return this.is_agent_online({ email });
  }

  /** Envia um template para o usuário em uma inbox opcional. */
  send_template(p: {
    template: TemplateMessage;
    id_user: string;
    inbox_id?: number;
  }): Promise<null> {
    console.log(
      `Simulando envio de template via chatwoot: template_or_text=${
        JSON.stringify(p.template)
      } - id_user=${p.id_user} - inbox_id=${p.inbox_id}`,
    );
    if (this._sendTemplateResult === MOCK_FIXTURE_UNSET) {
      return Promise.reject(
        new Error("Fixture de send_template indisponivel no mock."),
      );
    }
    this.templates_enviados.push(p);
    return Promise.resolve(this._sendTemplateResult);
  }
  /** Envia um template diretamente para um telefone. */
  async send_template_number(p: {
    template: TemplateMessage;
    phone_number: string;
    inbox_id?: number;
  }): Promise<null> {
    console.log(
      `Simulando envio de template via chatwoot: template_or_text=${
        JSON.stringify(p.template)
      } - id_user=${p.phone_number} - inbox_id=${p.inbox_id}`,
    );
    if (
      await this.get_id_user_from_number({ phone_number: p.phone_number }) ===
        null
    ) {
      throw new Error("Nao foi possivel extrair id_user do telefone.");
    }
    if (this._sendTemplateNumberResult === MOCK_FIXTURE_UNSET) {
      throw new Error("Fixture de send_template_number indisponivel no mock.");
    }
    this.templates_enviados_numero.push(p);
    return this._sendTemplateNumberResult;
  }

  /** Transfere uma conversa para uma pessoa ou time. */
  send_to_human(
    p: {
      id_user: string;
      conversation_id?: never;
      team_destination?: string;
      person_destination?: string;
      assign_to_person_team?: boolean;
    } | {
      id_user?: never;
      conversation_id: number;
      team_destination?: string;
      person_destination?: string;
      assign_to_person_team?: boolean;
    },
  ): Promise<true | null> {
    this._validateConversationTarget(p);
    console.log(`simulando send_to_human: ${JSON.stringify(p)}`);
    if (!p.team_destination && !p.person_destination) {
      throw new Error("Sem time ou pessoa de destino");
    }

    if (p.team_destination) {
      const team = this._findTeamByName(p.team_destination);
      if (!team && !p.person_destination) {
        return Promise.resolve(null);
      }
    }

    if (p.person_destination) {
      const assignee = this._findAgentByNameOrEmail(p.person_destination);
      if (!assignee) {
        return Promise.resolve(null);
      }
      this.conversation_info.meta.assignee = assignee;
    }

    return Promise.resolve(true);
  }

  /** Atribui uma conversa a uma pessoa. */
  assign_agent(
    p: ChatWootConversationTarget & ChatWootAgentDestination,
  ): Promise<boolean | null> {
    this._validateConversationTarget(p);
    console.log(`simulando assign_agent: ${JSON.stringify(p)}`);
    const assignee = this._findAgentByNameOrEmail(
      p.person_destination ?? p.email,
    );
    if (!assignee) {
      return Promise.resolve(null);
    }
    this.conversation_info.meta.assignee = assignee;
    return Promise.resolve(true);
  }

  /** Atribui uma conversa a um time. */
  assign_team(
    p: {
      id_user: string;
      conversation_id?: never;
      team_destination: string;
    } | {
      id_user?: never;
      conversation_id: number;
      team_destination: string;
    },
  ): Promise<boolean | null> {
    this._validateConversationTarget(p);
    console.log(`simulando assign_team: ${JSON.stringify(p)}`);
    if (!this._findTeamByName(p.team_destination)) {
      return Promise.resolve(null);
    }
    return Promise.resolve(true);
  }

  /** Atualiza o nome do contato de um usuário. */
  update_contact_name(p: { id_user: string; name: string }): Promise<boolean> {
    console.log(`simulando update_contact_name: ${JSON.stringify(p)}`);
    if (this._updateContactNameResult === MOCK_FIXTURE_UNSET) {
      return Promise.reject(
        new Error("Fixture de update_contact_name indisponivel no mock."),
      );
    }
    return Promise.resolve(this._updateContactNameResult);
  }

  /** Adiciona uma etiqueta à conversa. */
  add_label(p: ChatWootConversationTarget & { label: string }): Promise<void> {
    this._validateConversationTarget(p);
    console.log(`simulando add_label: ${JSON.stringify(p)}`);
    const label = this._normalizeLabel(p.label);
    const labels = this.conversation_info.labels ?? [];
    if (label && !labels.includes(label)) {
      this.conversation_info.labels = [...labels, label];
    }
    return Promise.resolve();
  }

  /** Substitui as etiquetas da conversa. */
  set_labels(
    p: ChatWootConversationTarget & { labels: string[] },
  ): Promise<void> {
    this._validateConversationTarget(p);
    console.log(`simulando set_labels: ${JSON.stringify(p)}`);
    const labels: string[] = [];
    for (const label of p.labels) {
      const normalized = this._normalizeLabel(label);
      if (normalized && !labels.includes(normalized)) {
        labels.push(normalized);
      }
    }
    this.conversation_info.labels = labels;
    return Promise.resolve();
  }

  /** Envia uma nota privada à conversa. */
  send_private_note(
    p: ChatWootConversationTarget & { content: string },
  ): Promise<void> {
    this._validateConversationTarget(p);
    console.log(`simulando send_private_note: ${JSON.stringify(p)}`);
    this.notas_privadas.push(p);
    return Promise.resolve();
  }

  /** Lista os times disponíveis. */
  get_teams(): Promise<Team[]> {
    console.log(`simulando get_teams`);
    return Promise.resolve(this.teams);
  }

  /** Lista os integrantes de um time. */
  get_team_members(p: { team_id: number }): Promise<TeamMember[]> {
    console.log(`simulando get_team_members: ${JSON.stringify(p)}`);
    return Promise.resolve(this.team_members[p.team_id] ?? []);
  }

  /** Lista os agentes disponíveis. */
  list_agents(): Promise<AgentInfo[]> {
    console.log(`simulando list_agents`);
    return Promise.resolve(this.agents);
  }

  /** Remove atribuições de pessoa ou time da conversa. */
  unassign_conversation(
    p: ChatWootConversationTarget & { assignee?: boolean; team?: boolean },
  ): Promise<void> {
    this._validateConversationTarget(p);
    console.log(`simulando unassign_conversation: ${JSON.stringify(p)}`);
    if (p.assignee) {
      delete this.conversation_info.meta.assignee;
    }
    return Promise.resolve();
  }

  /** Indica se um agente está online. */
  is_agent_online(p: { email: string }): Promise<boolean> {
    return Promise.resolve(
      Boolean(
        this.agents.find((a) =>
          a.email === p.email && a.availability_status === "online"
        ),
      ),
    );
  }

  /** Retorna os detalhes da conversa escolhida. */
  get_conversation_details(
    p: ChatWootConversationTarget,
  ): Promise<ConversationInfo> {
    this._validateConversationTarget(p);
    return Promise.resolve(this.conversation_info);
  }

  /** Altera o status da conversa. */
  toggle_conversation_status(
    p: ChatWootConversationTarget & {
      status: ChatWootConversationStatus;
      snoozed_until?: number;
    },
  ): Promise<void> {
    this._validateConversationTarget(p);
    console.log(`simulando toggle_conversation: ${JSON.stringify(p)}`);
    if (p.snoozed_until !== undefined && p.status !== "snoozed") {
      throw new Error("snoozed_until só pode ser usado com status snoozed");
    }
    this.conversation_info.status = p.status;
    this.conversation_info.snoozed_until = p.snoozed_until ?? null;
    return Promise.resolve();
  }

  /** Lista conversas conhecidas de um usuário, com filtro opcional de status. */
  get_user_conversations(p: {
    id_user: string;
    statuses?: ChatWootConversationStatus[];
  }): Promise<ChatWootConversationSummary[]> {
    console.log(`simulando get_user_conversations: ${JSON.stringify(p)}`);
    const conversations = [this.conversation_info];
    return Promise.resolve(
      conversations
        .filter((conversation) =>
          !p.statuses || p.statuses.includes(
            conversation.status as ChatWootConversationStatus,
          )
        )
        .map((conversation) => ({
          id: conversation.id,
          inbox_id: conversation.inbox_id,
          status: conversation.status,
          snoozed_until: conversation.snoozed_until,
        })),
    );
  }

  /** @internal Valida o XOR entre usuário e conversa. */
  private _validateConversationTarget(p: {
    id_user?: string;
    conversation_id?: number;
  }): void {
    const hasIdUser = p.id_user !== undefined;
    const hasConversationId = p.conversation_id !== undefined;
    if (hasIdUser === hasConversationId) {
      throw new Error("Informe id_user ou conversation_id, mas não ambos.");
    }
    if (hasIdUser && !p.id_user?.trim()) {
      throw new Error("id_user inválido.");
    }
    if (hasConversationId && !Number.isInteger(p.conversation_id)) {
      throw new Error("conversation_id inválido.");
    }
  }

  /** @internal Localiza um agente por nome ou e-mail. */
  private _findAgentByNameOrEmail(
    destination: string,
  ): ChatWootAssignee | null {
    const agent = this.agents.find((agent) =>
      agent.email === destination || agent.name === destination
    );
    if (agent) {
      return agent;
    }

    for (const members of Object.values(this.team_members)) {
      const member = members.find((member) =>
        member.email === destination || member.name === destination
      );
      if (member) {
        return {
          id: member.id,
          account_id: member.account_id,
          auto_offline: member.auto_offline,
          confirmed: member.confirmed,
          email: member.email,
          available_name: member.available_name,
          name: member.name,
          role: member.role,
          thumbnail: member.thumbnail,
        };
      }
    }

    return null;
  }

  /** @internal Localiza um time pelo nome normalizado. */
  private _findTeamByName(name: string): Team | null {
    const destination = this._normalizeTeamName(name);
    return this.teams.find((team) =>
      this._normalizeTeamName(team.name) === destination
    ) ?? null;
  }

  /** @internal Normaliza o nome de um time para comparação. */
  private _normalizeTeamName(name: string): string {
    return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .trim();
  }

  /** @internal Normaliza uma etiqueta para o formato aceito. */
  private _normalizeLabel(label: string): string {
    return label.replaceAll(" ", "_").toLowerCase();
  }
}
