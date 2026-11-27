/** API programatica publica da plataforma no contexto da conta atual. */
import { wrapper } from "./decorators.ts";

/** Valores primitivos aceitos nos DTOs da PortalAPI. */
export type PortalJsonPrimitive = string | number | boolean | null;
/** Valores JSON aceitos nos DTOs da PortalAPI. */
export type PortalJsonValue =
  | PortalJsonPrimitive
  | PortalObject
  | PortalJsonValue[];

/** Objeto composto exclusivamente por valores JSON. */
export type PortalObject = { [key: string]: PortalJsonValue };
/** Timestamp ISO 8601 que deve conter timezone ou offset explícito. */
export type IsoDateTime = string;

/** Envelope de sucesso da PortalAPI. */
export type PortalSuccess<T> = {
  ok: true;
  dados: T;
};

/** Envelope de falha funcional e sanitizada da PortalAPI. */
export type PortalFailure = {
  ok: false;
  erro: {
    codigo: string;
    mensagem: string;
    recuperavel: boolean;
    campo?: string;
  };
};

/**
 * Resposta discriminada de uma operação da PortalAPI.
 *
 * Verifique `ok` antes de acessar `dados` ou `erro`; um envelope de transporte
 * bem-sucedido não converte uma falha funcional em sucesso.
 */
export type PortalResponse<T> = PortalSuccess<T> | PortalFailure;

function mockPortalResponse<T>(): Promise<PortalResponse<T>> {
  return Promise.resolve({
    ok: false,
    erro: {
      codigo: "mock_fixture_indisponivel",
      mensagem: "O MOCK nao possui fixture canonica para esta operacao.",
      recuperavel: false,
    },
  });
}

/** Metadados canônicos de paginação. */
export type Paginacao = {
  pagina: number;
  por_pagina: number;
  total: number;
  total_paginas: number;
};

/** Coleção paginada de DTOs canônicos. */
export type ListaPaginada<T> = {
  itens: T[];
  paginacao: Paginacao;
};

/** Projeta os campos solicitados em operações de listagem. */
export type ProjetarCampos<T, P> = P extends { campos: infer C }
  ? C extends readonly [] ? T
  : C extends readonly (infer K)[]
    ? T extends unknown ? Pick<T, Extract<K, keyof T>>
    : never
  : T
  : T;
/** Obtém as chaves de todos os membros de uma união. */
export type ChavesDaUniao<T> = T extends unknown ? keyof T : never;

/** Contagens de impacto retornadas antes ou durante uma exclusão. */
export type ExclusaoImpacto = {
  definicoes_recorrentes: number;
  tarefas_futuras: number;
  ocorrencias_pendentes: number;
  ocorrencias_claimed: number;
  ocorrencias_executing: number;
  ocorrencias_uncertain: number;
};

/** Campos comuns aos resultados estruturados de exclusão. */
export type ExclusaoResultadoBase = {
  deletado: boolean;
  confirmacao_necessaria: boolean;
  conflito_execucao: boolean;
  impacto: ExclusaoImpacto;
  mensagem: string;
};

/** Resultado da tentativa de exclusão de um robô. */
export type ExclusaoRoboResultado = ExclusaoResultadoBase & {
  id_robo: number;
};

/** Resultado da tentativa de exclusão de um Microapp. */
export type ExclusaoMicroappResultado = ExclusaoResultadoBase & {
  id_microapp: number;
};

function mockDeletionResponse<
  T extends { id_robo: number } | { id_microapp: number },
>(): Promise<PortalResponse<T & ExclusaoResultadoBase>> {
  return Promise.resolve({
    ok: false,
    erro: {
      codigo: "mock_exclusao_indisponivel",
      mensagem:
        "O MOCK nao possui estado real para calcular impacto ou confirmar exclusoes.",
      recuperavel: false,
    },
  });
}

function confirmarAcaoValida(value: unknown): value is boolean | undefined {
  return value === undefined || typeof value === "boolean";
}

/** Leitura de uma chave de estado, distinguindo ausência de valor nulo. */
export type EstadoValor<T> = {
  chave: string;
  encontrado: boolean;
  conteudo: T | null;
};

/** Resultado de uma alteração de chave única. */
export type EstadoAlteracao = {
  aplicado: boolean;
  chave: string;
};

/** Resultado de uma alteração atômica de várias chaves. */
export type EstadoAlteracaoMultipla = {
  aplicado: boolean;
  chaves: string[];
};

/** Lista de chaves de um store contextual. */
export type EstadoChaves = { chaves: string[] };
/** Alvo contextual ou explícito de estado de usuário. */
export type EstadoUsuarioAlvo =
  | { id_robo: number; id_usuario: string }
  | { id_robo?: never; id_usuario?: never };
/** Alvo opcional de estado de robô. */
export type EstadoRoboAlvo = { id_robo?: number };
/** Alvo opcional de estado de conta. */
export type EstadoContaAlvo = { id_conta?: number };

/** Base compartilhada pelas operações de estado da PortalAPI. */
@wrapper
class EstadoAdapter<T, Alvo extends object> {
  /** Lê uma chave do estado. */
  get(_p: Alvo & { chave: string }): Promise<PortalResponse<EstadoValor<T>>> {
    return mockPortalResponse();
  }

  /** Lê todas as chaves e valores do estado. */
  get_all(_p: Alvo = {} as Alvo): Promise<PortalResponse<Record<string, T>>> {
    return mockPortalResponse();
  }

  /** Lista as chaves existentes no estado. */
  get_all_keys(_p: Alvo = {} as Alvo): Promise<PortalResponse<EstadoChaves>> {
    return mockPortalResponse();
  }

  /** Grava uma chave com condições CAS opcionais. */
  set(
    _p: Alvo & {
      chave: string;
      conteudo: T;
      expected_conteudo?: T;
      expected_ausente?: boolean;
    },
  ): Promise<PortalResponse<EstadoAlteracao>> {
    return mockPortalResponse();
  }

  /** Atualiza várias chaves atomicamente. */
  update(
    _p: Alvo & {
      valores: Record<string, T>;
      expected_conteudos?: Record<string, T>;
      expected_ausentes?: string[];
    },
  ): Promise<PortalResponse<EstadoAlteracaoMultipla>> {
    return mockPortalResponse();
  }

  /** Remove uma ou várias chaves com condições opcionais. */
  delete(
    _p: Alvo & {
      chave: string | string[];
      expected_conteudo?: T | Record<string, T>;
      expected_ausente?: boolean | string[];
    },
  ): Promise<PortalResponse<EstadoAlteracaoMultipla>> {
    return mockPortalResponse();
  }

  /** Remove todas as chaves do alvo. */
  del_all(_p: Alvo = {} as Alvo): Promise<PortalResponse<{ aplicado: true }>> {
    return mockPortalResponse();
  }
}

/** Tipo base dos adaptadores de estado da PortalAPI. */
export type { EstadoAdapter };

/** Estado estruturado de um usuário pelo contexto ou por IDs explícitos. */
export class InfosUserAdapter
  extends EstadoAdapter<PortalJsonValue, EstadoUsuarioAlvo> {}
/** Estado textual de um usuário pelo contexto ou por IDs explícitos. */
export class VarsUserAdapter extends EstadoAdapter<string, EstadoUsuarioAlvo> {}
/** Estado estruturado de um robô pelo contexto ou por ID explícito. */
export class InfosRoboAdapter
  extends EstadoAdapter<PortalJsonValue, EstadoRoboAlvo> {}
/** Estado estruturado de uma conta pelo contexto ou por ID explícito. */
export class InfosContaAdapter
  extends EstadoAdapter<PortalJsonValue, EstadoContaAlvo> {}

/** Disponibilidade e ativação do follow-up. */
export type FollowUpStatus = { disponivel: boolean; ativo: boolean };

/** Operações de follow-up pelo contexto ou por IDs explícitos. */
@wrapper
export class FollowUpAdapter {
  /** Consulta o estado atual do follow-up. */
  status(_p: EstadoUsuarioAlvo = {}): Promise<PortalResponse<FollowUpStatus>> {
    return mockPortalResponse();
  }

  /** Ativa o follow-up disponível. */
  ativar(_p: EstadoUsuarioAlvo = {}): Promise<PortalResponse<FollowUpStatus>> {
    return mockPortalResponse();
  }

  /** Desativa o follow-up atual. */
  desativar(
    _p: EstadoUsuarioAlvo = {},
  ): Promise<PortalResponse<FollowUpStatus>> {
    return mockPortalResponse();
  }
}

/** Conta associada a um robô. */
export type RoboConta = {
  id: number;
  cnpj: string | null;
  razao_social: string | null;
  nome_fantasia: string | null;
  descricao: string | null;
  ativa: boolean;
  criado_em: IsoDateTime | null;
};

/** Configuração pública de um fluxo. */
export type Fluxo = {
  id: number;
  id_robo: number;
  configuracoes: PortalObject;
  etapas: PortalObject[];
  ids_integracoes: number[] | null;
  atualizado_em: IsoDateTime | null;
};

/** Robô retornado pelas operações administrativas. */
export type Robo = {
  id: number;
  id_conta: number;
  ativo: boolean;
  nome: string;
  personalidade: string;
  identificacao: string | null;
  criado_em: IsoDateTime | null;
  atualizado_em: IsoDateTime | null;
  conta: RoboConta | null;
  fluxo: Fluxo | null;
};

/** Operação JSON Patch que adiciona um valor. */
export type JsonPatchAdd = {
  op: "add";
  path: `/${string}`;
  value: PortalJsonValue;
};

/** Operação JSON Patch que substitui um valor. */
export type JsonPatchReplace = {
  op: "replace";
  path: `/${string}`;
  value: PortalJsonValue;
};

/** Operação JSON Patch que remove um valor. */
export type JsonPatchRemove = {
  op: "remove";
  path: `/${string}`;
  value?: never;
};

/** Operação JSON Patch discriminada pelo campo `op`. */
export type JsonPatchOperation =
  | JsonPatchAdd
  | JsonPatchReplace
  | JsonPatchRemove;

/** Filtros e projeção da listagem de robôs. */
export type RobosListarParams = {
  id_robo?: number;
  campos?: readonly (keyof Robo)[];
};

/** Resultado inferido para os filtros da listagem de robôs. */
export type RobosListarResultado<P> = P extends { id_robo: number }
  ? ProjetarCampos<Robo, P>
  : ProjetarCampos<Robo, P>[];

/** Operações administrativas de robôs e seus fluxos. */
@wrapper
export class RobosAdapter {
  /** Lista robôs ou retorna um robô quando `id_robo` é informado. */
  listar<
    const P extends RobosListarParams | undefined = undefined,
  >(_p?: P): Promise<PortalResponse<RobosListarResultado<P>>> {
    return mockPortalResponse();
  }

  /** Cria um robô. */
  criar(_p: {
    nome: string;
    personalidade: string;
    identificacao?: string | null;
  }): Promise<PortalResponse<Robo>> {
    return mockPortalResponse();
  }

  /** Edita um robô usando o timestamp de controle informado. */
  editar(_p: {
    id_robo: number;
    atualizado_em: IsoDateTime;
    nome?: string | null;
    personalidade?: string | null;
    identificacao?: string | null;
    ativo?: boolean | null;
  }): Promise<PortalResponse<Robo>> {
    return mockPortalResponse();
  }

  /** Consulta impacto ou confirma a exclusão de um robô. */
  deletar(p: { id_robo: number; confirmar_acao?: boolean }): Promise<
    PortalResponse<ExclusaoRoboResultado>
  > {
    if (!confirmarAcaoValida(p.confirmar_acao)) {
      return Promise.resolve({
        ok: false,
        erro: {
          codigo: "erro_validacao",
          mensagem: "confirmar_acao deve ser booleano.",
          recuperavel: true,
        },
      });
    }
    return mockDeletionResponse();
  }

  /** Busca o fluxo atual de um robô. */
  fluxo_buscar(_p: { id_robo: number }): Promise<PortalResponse<Fluxo>> {
    return mockPortalResponse();
  }

  /** Atualiza um fluxo por operações JSON Patch. */
  fluxo_atualizar(_p: {
    id_robo: number;
    patch_ops: JsonPatchOperation[];
    atualizado_em: IsoDateTime;
  }): Promise<PortalResponse<Fluxo>> {
    return mockPortalResponse();
  }

  /** Cria o fluxo de um robô. */
  fluxo_criar(_p: {
    id_robo: number;
    configuracoes: PortalObject;
    etapas: PortalObject[];
    ids_integracoes?: number[] | null;
  }): Promise<PortalResponse<Fluxo>> {
    return mockPortalResponse();
  }
}

/** Tipos de canal administráveis pela PortalAPI. */
export type CanalTipo =
  | "whatsapp"
  | "whatsapp_no"
  | "chatwoot"
  | "telegram"
  | "livechat";

/** Campos comuns a todos os canais. */
export type CanalBase<T extends CanalTipo> = {
  id: string;
  tipo: T;
  id_robo: number | null;
  identificacao: string | null;
  criado_em: IsoDateTime | null;
  ativo: boolean;
};

/** Canal oficial de WhatsApp. */
export type CanalWhatsapp = CanalBase<"whatsapp"> & {
  id_telefone: string | null;
  id_conta_empresarial: string | null;
  identificadores_administradores: string | null;
};

/** Estado de conexão observado para um canal. */
export type StatusConexaoCanal =
  | "conectado"
  | "desconectado"
  | "conectando"
  | "desconhecido";

/** Estado do ciclo de vida de uma interface direta. */
export type StatusCicloVidaCanal =
  | "ativo"
  | "provisionando"
  | "falha_provisionamento_limpa"
  | "falha_limpeza_provedor"
  | "exclusao_provedor_pendente"
  | "falha_exclusao_provedor"
  | "excluido_no_provedor"
  | "desconhecido";

/** Canal direto `whatsapp_no`. */
export type CanalWhatsappNo = CanalBase<"whatsapp_no"> & {
  nome_instancia: string;
  identificador_proprietario: string | null;
  status_conexao: StatusConexaoCanal | null;
  status_ciclo_vida: StatusCicloVidaCanal | null;
  limpeza_pendente: boolean;
  atualizado_em: IsoDateTime | null;
};

/** Canal integrado ao Chatwoot. */
export type CanalChatwoot = CanalBase<"chatwoot"> & {
  endereco: string | null;
  id_conta_chatwoot: string | null;
  ativo: true;
};

/** Canal do Telegram. */
export type CanalTelegram = CanalBase<"telegram">;

/** Canal de livechat. */
export type CanalLivechat = CanalBase<"livechat"> & {
  identificadores_administradores: string | null;
};

/** União discriminada dos canais públicos. */
export type Canal =
  | CanalWhatsapp
  | CanalWhatsappNo
  | CanalChatwoot
  | CanalTelegram
  | CanalLivechat;

/** Canal selecionado pelo seu discriminante `tipo`. */
export type CanalPorTipo<T extends CanalTipo> = Extract<Canal, { tipo: T }>;
/** Campos projetáveis da união de canais. */
export type CanalCampo = ChavesDaUniao<Canal>;

/** Filtros e projeção da listagem de canais. */
export type CanaisListarParams = {
  id_canal?: string;
  tipo?: CanalTipo;
  id_robo?: number;
  incluir_inativos?: boolean;
  campos?: readonly CanalCampo[];
};

/** Item inferido para os filtros da listagem de canais. */
export type CanalListarItem<P> = P extends { tipo: infer T extends CanalTipo }
  ? ProjetarCampos<CanalPorTipo<T>, P>
  : ProjetarCampos<Canal, P>;
/** Resultado inferido para a listagem de canais. */
export type CanaisListarResultado<P> = P extends { id_canal: string }
  ? CanalListarItem<P>
  : CanalListarItem<P>[];

/** Campos comuns para criar ou editar um canal. */
export type CanalWriteBase<T extends CanalTipo> = {
  tipo: T;
  id_robo?: number | null;
  identificacao?: string | null;
};

/** Parâmetros de escrita de um canal oficial de WhatsApp. */
export type CanalWhatsappWriteParams = CanalWriteBase<"whatsapp"> & {
  id_telefone?: string | null;
  business_account_id?: string | null;
  token?: string | null;
  token_verificacao?: string | null;
  identificadores_adm?: string | null;
};

/** Parâmetros de escrita de um canal direto `whatsapp_no`. */
export type CanalWhatsappNoWriteParams = CanalWriteBase<"whatsapp_no">;

/** Parâmetros de escrita de um canal Chatwoot. */
export type CanalChatwootWriteParams = CanalWriteBase<"chatwoot"> & {
  endpoint?: string | null;
  account_id?: string | null;
  bot_account_token?: string | null;
  user_account_token?: string | null;
};

/** Parâmetros de escrita de um canal Telegram. */
export type CanalTelegramWriteParams = CanalWriteBase<"telegram"> & {
  token?: string | null;
};

/** Parâmetros de escrita de um canal de livechat. */
export type CanalLivechatWriteParams = CanalWriteBase<"livechat"> & {
  token?: string | null;
  identificadores_adm?: string | null;
};

/** Parâmetros discriminados de escrita de canais. */
export type CanalWriteParams =
  | CanalWhatsappWriteParams
  | CanalWhatsappNoWriteParams
  | CanalChatwootWriteParams
  | CanalTelegramWriteParams
  | CanalLivechatWriteParams;

/** Resultado de exclusão específico para o tipo do canal. */
export type CanalDeleteResultado<T extends CanalTipo = CanalTipo> = T extends
  "whatsapp_no" ? {
    deletado: boolean;
    id: string;
    tipo: "whatsapp_no";
    status_exclusao: "concluido" | "pendente";
    status_ciclo_vida: StatusCicloVidaCanal | null;
    limpeza_pendente: boolean;
  }
  : { deletado: true; id: string; tipo: T };

/** Estado de conexão conhecido ou explicitamente desconhecido. */
export type CanalStatus<T extends "whatsapp_no" | "chatwoot"> =
  & {
    id: string;
    tipo: T;
  }
  & (
    | {
      status_conexao: Exclude<StatusConexaoCanal, "desconhecido">;
      status_consulta: "conhecido";
    }
    | {
      status_conexao: "desconhecido";
      status_consulta: "desconhecido";
    }
  )
  & (T extends "whatsapp_no" ? { identificador_proprietario: string | null }
    : object);

/** QR temporário para provisionar um canal compatível. */
export type CanalQr<T extends "whatsapp_no" | "chatwoot"> = {
  id: string;
  tipo: T;
  codigo_qr_base64: string;
  expira_em_segundos: number;
  expira_em: IsoDateTime;
} & (T extends "whatsapp_no" ? { contador: number } : object);

/** Resultado da desconexão de um canal direto. */
export type CanalDesconexaoWhatsappNo = {
  id: string;
  tipo: "whatsapp_no";
  status_conexao: "desconectado";
  identificador_proprietario: null;
};

/** Resultado canônico do envio de um template. */
export type EnvioTemplateResultado = {
  id_canal: string;
  id_usuario: string;
  nome_template: string;
  componentes: PortalObject[] | null;
  id_inbox: number | null;
};

/** Operações administrativas e de envio dos canais. */
@wrapper
export class CanaisAdapter {
  /** Lista canais ou retorna um canal quando `id_canal` é informado. */
  listar<
    const P extends CanaisListarParams | undefined = undefined,
  >(_p?: P): Promise<PortalResponse<CanaisListarResultado<P>>> {
    return mockPortalResponse();
  }

  /** Cria um canal conforme o discriminante `tipo`. */
  criar(_p: CanalWriteParams): Promise<PortalResponse<Canal>> {
    return mockPortalResponse();
  }

  /** Edita um canal conforme o discriminante `tipo`. */
  editar(_p: CanalWriteParams & { id_canal: string }): Promise<
    PortalResponse<Canal>
  > {
    return mockPortalResponse();
  }

  /** Envia um template por um canal configurado. */
  enviar_template(_p: {
    id_canal: string;
    id_usuario: string;
    nome_template: string;
    componentes?: PortalObject[] | null;
    id_inbox?: number | null;
  }): Promise<PortalResponse<EnvioTemplateResultado>> {
    return mockPortalResponse();
  }

  /** Exclui um canal e retorna o resultado específico do tipo. */
  deletar<const T extends CanalTipo>(
    _p: { tipo: T; id_canal: string },
  ): Promise<
    PortalResponse<CanalDeleteResultado<T>>
  > {
    return mockPortalResponse();
  }

  /** Consulta o estado de conexão de um canal compatível. */
  status<const T extends "whatsapp_no" | "chatwoot">(
    _p: { tipo: T; id_canal: string },
  ): Promise<PortalResponse<CanalStatus<T>>> {
    return mockPortalResponse();
  }

  /** Obtém o QR temporário de provisionamento. */
  qr<const T extends "whatsapp_no" | "chatwoot">(
    _p: { tipo: T; id_canal: string },
  ): Promise<PortalResponse<CanalQr<T>>> {
    return mockPortalResponse();
  }

  /** Desconecta uma interface direta de WhatsApp. */
  desconectar(_p: { tipo: "whatsapp_no"; id_canal: string }): Promise<
    PortalResponse<CanalDesconexaoWhatsappNo>
  > {
    return mockPortalResponse();
  }
}

/** Filtros disponíveis para consultar conversas. */
export type ConversaFiltros = {
  etapa?: string;
  canal?: string;
  status?: string;
  origem?: string;
  tipo_conversa?: "grupo" | "individual";
  busca?: string;
  stemming?: boolean;
  data_inicio?: IsoDateTime;
  data_fim?: IsoDateTime;
  minimo_mensagens?: number;
  maximo_mensagens?: number;
  var_chave?: string;
  var_valor?: string;
  utm_source?: string;
  utm_campaign?: string;
  utm_medium?: string;
  utm_content?: string;
  utm_term?: string;
  id_campanha?: number | string;
};

/** Resumo de uma conversa em resultados de listagem. */
export type ConversaResumo = {
  id_usuario: string;
  id_robo: number;
  ultima_interacao: IsoDateTime | null;
  identificacao_robo: string;
  is_grupo: boolean;
  nome_grupo?: string;
  interfaces_historicas: Array<{ tipo: string; id_canal: string }>;
  interface_mais_recente: { tipo: string; id_canal: string } | null;
};

/** Detalhes públicos de uma conversa específica. */
export type ConversaDetalhe = {
  nome: string;
  canal: string;
  etapa: string;
  msgs_trocadas: number;
  spammer: PortalJsonValue;
  bloqueado: boolean;
  id_usuario: string;
  id_robo: number;
  status_conversa: {
    valor:
      | "andamento"
      | "finalizada"
      | "follow_up"
      | "abandonada"
      | "nao_monitorado"
      | "desconhecido";
    label: string;
  };
  is_grupo: boolean;
  nome_grupo?: string;
  interfaces_historicas: Array<{ tipo: string; id_canal: string }>;
  interface_mais_recente: { tipo: string; id_canal: string } | null;
};

/** Parâmetros de filtro, projeção e paginação de conversas. */
export type ConversasListarParams = {
  id_robo?: number;
  id_usuario?: string;
  id_canal?: string;
  filtros?: ConversaFiltros;
  campos?: readonly (keyof ConversaResumo | keyof ConversaDetalhe)[];
  pagina?: number;
  por_pagina?: number;
  ordenar_por?: "ultima_interacao" | "total_mensagens";
  ordem?: "asc" | "desc";
  apenas_contagem?: boolean;
};

/** Resultado inferido para uma consulta de conversas. */
export type ConversasListarResultado<P> = P extends {
  id_robo: number;
  id_usuario: string;
} ? ProjetarCampos<ConversaDetalhe, P>
  : P extends { apenas_contagem: true } ? { total: number }
  : ListaPaginada<ProjetarCampos<ConversaResumo, P>>;

/** Conteúdo de uma mensagem retornada no histórico. */
export type ConteudoMensagemHistorico = {
  texto?: string | null;
  midia?: string;
  audio?: string;
};

/** Mensagem pública do histórico de uma conversa. */
export type MensagemHistorico = {
  conteudo: ConteudoMensagemHistorico;
  origem: "robo" | "humano" | "cliente";
  tipo: "padrao" | "debug" | "aviso" | "template" | "instrucao" | "FollowUp";
  modelo?: string;
  timestamp: IsoDateTime;
  tracking?: PortalObject;
  tool_call_id?: string;
  metadados?: { grupo: PortalObject };
  estado?: PortalObject;
  interface?: { Tipo?: string | null; IdInterface?: string | number | null };
  id_agendamento_prospeccao?: number;
};

/** Dados de tracking associados a uma mensagem da janela consultada. */
export type TrackingMensagem = {
  message_id: number | null;
  id_robo: number | null;
  id_usuario: string | null;
  origem: string | null;
  tipo: string | null;
  timestamp: IsoDateTime | null;
  tracking: PortalObject;
  valor_deduplicacao?: PortalJsonValue;
};

/** Valores distintos de tracking encontrados na janela consultada. */
export type TrackingDistintos = {
  source_id: PortalJsonValue[];
  headline: PortalJsonValue[];
  source_url: PortalJsonValue[];
  ctwa_clid: PortalJsonValue[];
  utm_campaign: PortalJsonValue[];
  utm_source: PortalJsonValue[];
  referer: PortalJsonValue[];
  url_atual: PortalJsonValue[];
};

/** Agregados de tracking calculados sobre a janela do histórico. */
export type ConversaTracking = {
  tracking: PortalObject;
  tracking_mais_recente: PortalObject;
  tracking_regra: "mais_recente_na_janela";
  tracking_mensagens: TrackingMensagem[];
  tracking_distintos: TrackingDistintos;
  total_tracking: number;
};

/** Histórico sem os agregados de tracking. */
export type ConversaHistoricoSemTracking = {
  total_mensagens: number;
  mensagens: MensagemHistorico[];
};

/** Histórico com mensagens e agregados de tracking. */
export type ConversaHistorico =
  & ConversaHistoricoSemTracking
  & ConversaTracking;

/** Tracking agregado sem a lista de mensagens. */
export type ConversaHistoricoApenasTracking = {
  total_mensagens: number;
  mensagens?: never;
} & ConversaTracking;

/** Parâmetros que definem a janela e a projeção do histórico. */
export type ConversaHistoricoParams = {
  id_robo: number;
  id_usuario: string;
  id_canal?: string;
  include_debug?: boolean;
  data_inicio?: IsoDateTime;
  data_fim?: IsoDateTime;
  offset?: number;
  limite?: number;
  incluir_tracking?: boolean;
  apenas_tracking?: boolean;
  deduplicar_tracking?: boolean;
  campo_deduplicacao_tracking?: string | null;
};

/** Resultado inferido pelas opções de tracking do histórico. */
export type ConversaHistoricoResultado<P> = P extends { apenas_tracking: true }
  ? ConversaHistoricoApenasTracking
  : P extends { incluir_tracking: false } ? ConversaHistoricoSemTracking
  : ConversaHistorico;

/** Estado estruturado e textual associado a uma conversa. */
export type ConversaInformacoesLeitura = {
  infos_user: PortalObject;
  vars_user: Record<string, string>;
};

/** Leitura ou atualização discriminada das informações de conversa. */
export type ConversaInformacoesParams =
  | {
    id_robo: number;
    id_usuario: string;
    acao: "ler";
    infos?: never;
    vars?: never;
  }
  | {
    id_robo: number;
    id_usuario: string;
    acao: "atualizar";
    infos: PortalObject;
    vars?: Record<string, string>;
  }
  | {
    id_robo: number;
    id_usuario: string;
    acao: "atualizar";
    infos?: PortalObject;
    vars: Record<string, string>;
  };

/** Resultado inferido para leitura ou atualização de informações. */
export type ConversaInformacoesResultado<P> = P extends { acao: "ler" }
  ? ConversaInformacoesLeitura
  :
    & (P extends { infos: PortalObject } ? { infos_user: PortalObject }
      : object)
    & (P extends { vars: Record<string, string> }
      ? { vars_user: Record<string, string> }
      : object);

/** Consultas de conversas, histórico e estado associado. */
@wrapper
export class ConversasAdapter {
  /** Lista, conta ou detalha conversas conforme os filtros informados. */
  listar<
    const P extends ConversasListarParams | undefined = undefined,
  >(_p?: P): Promise<PortalResponse<ConversasListarResultado<P>>> {
    return mockPortalResponse();
  }

  /** Lê ou atualiza informações estruturadas e variáveis da conversa. */
  informacoes<const P extends ConversaInformacoesParams>(
    _p: P,
  ): Promise<PortalResponse<ConversaInformacoesResultado<P>>> {
    return mockPortalResponse();
  }

  /** Consulta uma janela do histórico com tracking opcional. */
  historico<const P extends ConversaHistoricoParams>(
    _p: P,
  ): Promise<PortalResponse<ConversaHistoricoResultado<P>>> {
    return mockPortalResponse();
  }

  /** Exporta as conversas selecionadas em CSV. */
  exportar_csv(
    _p: { id_robo?: number; filtros?: ConversaFiltros } = {},
  ): Promise<PortalResponse<{ csv: string }>> {
    return mockPortalResponse();
  }
}

/** Telefone rejeitado e respectivo motivo na campanha. */
export type TelefoneInvalidoCampanha = {
  numero: string;
  error: string;
};

/** Campanha e sua configuração pública. */
export type Campanha = {
  id: number;
  nome: string;
  nome_template: string | null;
  texto: string | null;
  id_interface: string | null;
  id_interface_whatsapp: string | null;
  id_interface_chatwoot: string | null;
  ativo: boolean;
  forcar_followup_sem_resposta: boolean;
  hora_inicio: number;
  hora_fim: number;
  mensagens_por_hora: number;
  dias_semana: number[];
  telefones: string[];
  telefones_invalidos: TelefoneInvalidoCampanha[];
  componentes: PortalObject;
  enviados: PortalJsonValue[] | null;
  metadados: PortalObject;
  criado_em: IsoDateTime | null;
  id_inbox_chatwoot: number | null;
};

/** Template disponível para uso em campanha. */
export type CampanhaTemplate = {
  nome: string;
  lingua: string;
  status: string;
  categoria: string | null;
  componentes: PortalObject[] | null;
  definicao_componentes: PortalObject[] | null;
  id_campanha: number | null;
};

/** Filtros e projeção da listagem de campanhas. */
export type CampanhasListarParams = {
  id_campanha?: number;
  id_interface?: string;
  id_robo?: number;
  campos?: readonly (keyof Campanha)[];
};

/** Resultado inferido para a listagem de campanhas. */
export type CampanhasListarResultado<P> = P extends {
  id_campanha: number;
  id_interface: string;
} ? ProjetarCampos<Campanha, P>
  : ProjetarCampos<Campanha, P>[];

/** Operações administrativas de campanhas. */
@wrapper
export class CampanhasAdapter {
  /** Lista campanhas ou retorna a campanha identificada. */
  listar<
    const P extends CampanhasListarParams | undefined = undefined,
  >(_p?: P): Promise<PortalResponse<CampanhasListarResultado<P>>> {
    return mockPortalResponse();
  }

  /** Cria uma campanha. */
  criar(_p: {
    id_interface: string;
    nome: string;
    hora_inicio: number;
    hora_fim: number;
    mensagens_por_hora: number;
    dias_semana: number[];
    texto?: string | null;
    nome_template?: string | null;
    telefones?: string[] | null;
    id_inbox_chatwoot?: number | null;
    forcar_followup_sem_resposta?: boolean;
  }): Promise<PortalResponse<Campanha>> {
    return mockPortalResponse();
  }

  /** Edita uma campanha existente. */
  editar(_p: {
    id_interface: string;
    id_campanha: number;
    nome?: string | null;
    texto?: string | null;
    nome_template?: string | null;
    hora_inicio?: number | null;
    hora_fim?: number | null;
    mensagens_por_hora?: number | null;
    dias_semana?: number[] | null;
    telefones?: string[] | null;
    ativo?: boolean | null;
    forcar_followup_sem_resposta?: boolean | null;
  }): Promise<PortalResponse<Campanha>> {
    return mockPortalResponse();
  }

  /** Exclui uma campanha. */
  deletar(_p: { id_interface: string; id_campanha: number }): Promise<
    PortalResponse<{ deletado: true; id_campanha: number }>
  > {
    return mockPortalResponse();
  }

  /** Lista templates disponíveis para uma interface. */
  templates(_p: { id_interface: string; inbox_id?: number | null }): Promise<
    PortalResponse<CampanhaTemplate[]>
  > {
    return mockPortalResponse();
  }
}

/** Tipos de integração CRM administráveis. */
export type IntegracaoTipo =
  | "cvcrm"
  | "email"
  | "bitrix"
  | "piperun"
  | "webhook"
  | "rdstation";

/** Integração configurada na conta. */
export type Integracao = {
  id: number;
  tipo: IntegracaoTipo;
  identificacao: string | null;
  configuracoes: PortalObject;
};

/** Operações administrativas de integrações. */
@wrapper
export class IntegracoesAdapter {
  /** Lista integrações ou retorna uma integração específica. */
  listar<
    const P extends { id_integracao?: number } | undefined = undefined,
  >(_p?: P): Promise<
    PortalResponse<
      P extends { id_integracao: number } ? Integracao : Integracao[]
    >
  > {
    return mockPortalResponse();
  }

  /** Cria uma integração. */
  criar(_p: {
    tipo: IntegracaoTipo;
    identificacao: string;
    configuracoes: PortalObject;
  }): Promise<PortalResponse<Integracao>> {
    return mockPortalResponse();
  }

  /** Edita uma integração. */
  editar(_p: {
    id_integracao: number;
    tipo?: IntegracaoTipo | null;
    identificacao?: string | null;
    configuracoes?: PortalObject | null;
  }): Promise<PortalResponse<Integracao>> {
    return mockPortalResponse();
  }

  /** Exclui uma integração. */
  deletar(_p: { id_integracao: number }): Promise<
    PortalResponse<{ deletado: true; id: number }>
  > {
    return mockPortalResponse();
  }
}

/** Fonte de dados vinculada a bancos de conhecimento. */
export type FonteDados = {
  id: number;
  nome: string;
  tipo: string;
  dados_integracao: PortalObject;
  ids_banco_conhecimentos: number[];
  id_conta: number;
  tempo_processamento: string;
  ultimo_processamento: IsoDateTime | null;
  processando: boolean;
};

/** Filtros e projeção da listagem de fontes de dados. */
export type FontesDadosListarParams = {
  id_fonte?: number;
  campos?: readonly (keyof FonteDados)[];
};

/** Resultado inferido para a listagem de fontes de dados. */
export type FontesDadosListarResultado<P> = P extends { id_fonte: number }
  ? ProjetarCampos<FonteDados, P>
  : ProjetarCampos<FonteDados, P>[];

/** Operações administrativas de fontes de dados. */
@wrapper
export class FontesDadosAdapter {
  /** Lista fontes ou retorna uma fonte específica. */
  listar<
    const P extends FontesDadosListarParams | undefined = undefined,
  >(_p?: P): Promise<PortalResponse<FontesDadosListarResultado<P>>> {
    return mockPortalResponse();
  }

  /** Cria uma fonte de dados. */
  criar(_p: {
    nome: string;
    tipo: string;
    dados_integracao: PortalObject;
    ids_banco_conhecimentos: number[];
    tempo_processamento?: string;
  }): Promise<PortalResponse<FonteDados>> {
    return mockPortalResponse();
  }

  /** Edita uma fonte de dados. */
  editar(_p: {
    id_fonte: number;
    nome?: string | null;
    tipo?: string | null;
    dados_integracao?: PortalObject | null;
    ids_banco_conhecimentos?: number[] | null;
    tempo_processamento?: string | null;
  }): Promise<PortalResponse<FonteDados>> {
    return mockPortalResponse();
  }

  /** Exclui uma fonte de dados. */
  deletar(_p: { id_fonte: number }): Promise<
    PortalResponse<{ deletado: true; id_fonte: number }>
  > {
    return mockPortalResponse();
  }

  /** Solicita o processamento de uma fonte de dados. */
  processar(_p: { id_fonte: number }): Promise<
    PortalResponse<{ aceito: true; enfileirado: true; id_fonte: number }>
  > {
    return mockPortalResponse();
  }
}

/** Banco de conhecimento disponível para consulta. */
export type BancoConhecimento = {
  id: number;
  nome: string;
  descricao: string | null;
  tipo: string | null;
  quantidade_conhecimentos: number;
};

/** Resultado de uma pesquisa em bancos de conhecimento. */
export type PesquisaBancoConhecimento = {
  entidades: PortalObject[];
  total_entidades: number;
  total_resultados: number;
  consulta: string;
};

/** Operações de bancos de conhecimento. */
@wrapper
export class BancoConhecimentosAdapter {
  /** Lista bancos ou retorna um banco específico. */
  listar<
    const P extends { id_banco?: number } | undefined = undefined,
  >(_p?: P): Promise<
    PortalResponse<
      P extends { id_banco: number } ? BancoConhecimento
        : BancoConhecimento[]
    >
  > {
    return mockPortalResponse();
  }

  /** Cria um banco de conhecimento. */
  criar(_p: {
    nome: string;
    descricao?: string | null;
    tipo?: string | null;
  }): Promise<PortalResponse<BancoConhecimento>> {
    return mockPortalResponse();
  }

  /** Edita um banco de conhecimento. */
  editar(_p: {
    id_banco: number;
    nome?: string | null;
    descricao?: string | null;
    tipo?: string | null;
  }): Promise<PortalResponse<BancoConhecimento>> {
    return mockPortalResponse();
  }

  /** Exclui um banco de conhecimento. */
  deletar(_p: { id_banco: number }): Promise<
    PortalResponse<{ deletado: true; id: number }>
  > {
    return mockPortalResponse();
  }

  /** Pesquisa entidades nos bancos selecionados. */
  pesquisar(_p: {
    query: string;
    ids_bancos: number[];
    limite?: number;
  }): Promise<PortalResponse<PesquisaBancoConhecimento>> {
    return mockPortalResponse();
  }
}

/** Fontes de código reconhecidas para um Microapp. */
export type MicroappFonte = "git" | "zip";
/** Tipos de revisão pública de um Microapp. */
export type MicroappRevisionType = "artifact" | "git";

/** Parâmetro de construtor descrito no schema público do Microapp. */
export type MicroappSchemaParam = {
  name: string;
  type: string;
  description: string;
  default?: PortalJsonValue;
};

/** Schema público de configuração de um Microapp. */
export type MicroappSchemaResumo = {
  name: string;
  description: string;
  params: MicroappSchemaParam[];
};

/** Rota HTTP declarada por um Microapp. */
export type MicroappApi = {
  path: string;
  methods: Array<
    "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS"
  >;
  auth: "public";
};

/** Rota publicada com URL resolvida ou template de URL. */
export type MicroappApiPublicada =
  & MicroappApi
  & (
    | { url: string; url_template?: never }
    | { url?: never; url_template: string }
  );

/** Metadados públicos comuns de um Microapp. */
export type MicroappMetadados = {
  id: number;
  nome: string;
  url: string;
  branch: string;
  entrypoint: string;
  fonte: MicroappFonte;
  versao: number;
  version: number;
  project_id: string | null;
  revision: string | null;
  revision_type: MicroappRevisionType | null;
  lock_version: number | null;
  checksum: string | null;
  publico: boolean;
};

/** Resumo de Microapp retornado em listagens. */
export type MicroappResumo = MicroappMetadados & {
  editavel: boolean;
};

/** Detalhes de um Microapp cuja fonte é Git. */
export type MicroappDetalheGit = MicroappMetadados & {
  fonte: "git";
  user: string | null;
};

/** Detalhes de um Microapp cuja fonte é ZIP. */
export type MicroappDetalheZip = MicroappMetadados & {
  fonte: "zip";
  user: string | null;
  sdk: string | null;
  schema: MicroappSchemaResumo;
  apis: MicroappApi[];
};

/** Detalhes discriminados pela fonte do Microapp. */
export type MicroappDetalhe = MicroappDetalheGit | MicroappDetalheZip;
/** Projeções de Microapp retornadas pelo Portal. */
export type MicroappPortal = MicroappResumo | MicroappDetalhe;

/** Metadados privados do artefato, disponíveis somente quando autorizados. */
export type MicroappArtefato = {
  referencia_storage: string;
  checksum: string;
  versao: number;
  version: number;
  project_id: string;
  revision: string;
  revision_type: MicroappRevisionType;
  lock_version: number;
  owner_account_id: number;
};

/** Detalhes com a projeção autorizada do artefato. */
export type MicroappDetalheComArtefato<T extends MicroappDetalhe> = T extends {
  fonte: "zip";
} ? T & { artefato: MicroappArtefato }
  : T & { artefato: null };

/** Filtros e projeção da listagem de Microapps. */
export type MicroappsListarParams = {
  id_microapp?: number;
  editavel?: boolean;
  campos?: readonly (
    | keyof MicroappResumo
    | ChavesDaUniao<MicroappDetalhe>
    | "artefato"
  )[];
  incluir_artefato?: boolean;
};

/** Resultado inferido para a listagem de Microapps. */
export type MicroappsListarResultado<P> = P extends { id_microapp: number }
  ? P extends { incluir_artefato: true }
    ? ProjetarCampos<MicroappDetalheComArtefato<MicroappDetalhe>, P>
  : ProjetarCampos<MicroappDetalhe, P>
  : ProjetarCampos<MicroappResumo, P>[];

/** Identidade dos bytes usados por uma SDK candidata autorizada. */
export type SdkCandidata = {
  version: string;
  tree_sha256: string;
};

/** Metadados comuns retornados após validar ou publicar. */
export type MicroappPublicacaoMetadados = {
  id: number;
  nome: string;
  url: string;
  branch: string;
  entrypoint: string;
  fonte: MicroappFonte;
  publico: boolean;
  versao: number;
  version: number;
  checksum: string | null;
  project_id: string | null;
  revision: string | null;
  revision_type: MicroappRevisionType | null;
  lock_version: number | null;
  publication_id: string | null;
  validation_id: string | null;
  replayed: boolean;
  no_op: boolean;
  sdk: string | null;
  sdk_candidate?: SdkCandidata;
  schema: MicroappSchemaResumo;
  apis: MicroappApiPublicada[];
};

/** Estado discriminado de executabilidade da publicação. */
export type MicroappExecutavel =
  | {
    executavel: true;
    api_url: string;
    url_template?: never;
    motivo?: never;
  }
  | {
    executavel: false;
    api_url?: never;
    url_template: string;
    motivo: string;
  };

/** Resultado completo de uma publicação concluída. */
export type PublicacaoMicroapp =
  & MicroappPublicacaoMetadados
  & MicroappExecutavel;

/** Preview que exige confirmação antes de criar um Microapp global. */
export type PreviewPublicacaoMicroappGlobal = {
  confirmacao_necessaria: true;
  publico: true;
  visibilidade: "global";
  mensagem: string;
};

/** Publicação concluída ou preview de confirmação global. */
export type ResultadoPublicacaoMicroapp =
  | PublicacaoMicroapp
  | PreviewPublicacaoMicroappGlobal;

/** Metadados comuns de uma validação de Microapp. */
export type ValidacaoMicroappMetadados = {
  id: null;
  versao: 0;
  version: 0;
  checksum: string;
  project_id: string;
  revision: string;
  revision_type: MicroappRevisionType;
  lock_version: null;
  publication_id: string;
  validation_id: string;
  replayed: boolean;
  no_op: false;
  sdk_candidate?: SdkCandidata;
  schema: MicroappSchemaResumo;
  apis: MicroappApiPublicada[];
  executavel: false;
  url_template: string;
  motivo: string;
  api_url?: never;
};

/** Validação concluída com schema e versão da SDK reconhecidos. */
export type ValidacaoMicroappValida = ValidacaoMicroappMetadados & {
  valido: true;
  sdk: string;
};

/** Validação cujo artefato foi lido, mas não está apto a publicar. */
export type ValidacaoMicroappIncompleta = ValidacaoMicroappMetadados & {
  valido: false;
  sdk: null;
  erro: string;
  recuperavel: false;
};

/** Falha funcional anterior à geração do schema completo. */
export type ValidacaoMicroappFalha = {
  valido: false;
  erro: string;
  recuperavel: boolean;
};

/** Resultado discriminado da validação de um Microapp. */
export type ValidacaoMicroapp =
  | ValidacaoMicroappValida
  | ValidacaoMicroappIncompleta
  | ValidacaoMicroappFalha;

/** Estado terminal ou inconclusivo de um teste isolado. */
export type StatusTesteIsolado = "PASS" | "FAIL" | "INCOMPLETE";

/** Evidência sanitizada, mantida opaca pela SDK. */
export type EvidenciaTesteIsolado = Readonly<
  Record<string, PortalJsonValue>
>;

/** Operação genérica executada sobre um artefato validado em sandbox efêmera. */
export type ExecucaoMicroappIsolada = {
  interface: "ai_function" | "integration" | "api" | "web";
  alvo: string;
  entrada: PortalJsonValue;
  capacidades: string[];
  fixtures: Record<string, PortalJsonValue>;
  timeout_ms: number;
};

/** Identidade e operação necessárias para executar um artefato validado. */
export type TestarMicroappIsoladoParams = {
  validation_id: string;
  execucao: ExecucaoMicroappIsolada;
};

/** Resultado factual de uma operação executada no ambiente isolado. */
export type TesteIsoladoMicroapp = {
  validation_id: string;
  execucao_hash: string;
  status: StatusTesteIsolado;
  infrastructure_status: "PASS" | "INCOMPLETE";
  diagnostico: PortalJsonValue | null;
  evidencia: EvidenciaTesteIsolado;
};

/** Identidade opcional e consistente da revisão do artefato. */
export type MicroappRevisionInput =
  & {
    project_id?: string;
    artifact_sha256?: string;
  }
  & (
    | { revision?: never; revision_type?: never }
    | { revision: string; revision_type: MicroappRevisionType }
  );

/** Fonte ZIP enviada diretamente para validação ou publicação. */
export type MicroappZipSource = {
  nome: string;
  entrypoint: string;
  zip_base64: string;
  validation_id?: never;
};

/** Fonte já validada, identificada por `validation_id`. */
export type MicroappValidationSource = {
  validation_id: string;
  zip_base64?: never;
  nome?: string | null;
  entrypoint?: string | null;
};

/** Parâmetros com XOR entre ZIP e validação existente. */
export type ValidarMicroappParams =
  & MicroappRevisionInput
  & (MicroappZipSource | MicroappValidationSource)
  & (
    | { id_microapp?: never; publico?: boolean }
    | { id_microapp: number; publico?: never }
  )
  & { idempotency_key?: string };

/** Parâmetros específicos da criação de um Microapp ZIP. */
export type CriarMicroappZip = {
  id_microapp?: never;
  expected_lock_version?: never;
  publico?: boolean;
  confirmar_acao?: boolean;
};

/** Parâmetros específicos da atualização com lock otimista. */
export type AtualizarMicroappZip = {
  id_microapp: number;
  expected_lock_version: number;
  publico?: never;
  confirmar_acao?: never;
};

/** Parâmetros de publicação com fonte e alvo discriminados. */
export type PublicarMicroappParams =
  & MicroappRevisionInput
  & (MicroappZipSource | MicroappValidationSource)
  & (CriarMicroappZip | AtualizarMicroappZip)
  & { idempotency_key: string };

/** Capacidades disponíveis no contexto atual. */
export type MicroappCapacidades = {
  publicar_zip: boolean;
  publicar_zip_global: boolean;
  workspace_sandbox: boolean;
  webbrowser: boolean;
  portal_testes: boolean;
  storage_ok: boolean;
  api_base_url: string | null;
};

/** Resposta HTTP serializada de uma rota `@api`. */
export type MicroappExecucaoApi = {
  type: "response";
  status: number;
  headers: Record<string, string>;
  bodyType: "json" | "text" | "base64" | "empty";
  body: PortalJsonValue;
};

/** Operações administrativas, de publicação e execução de Microapps. */
@wrapper
export class MicroappsAdapter {
  /** Lista Microapps ou retorna os detalhes do item identificado. */
  listar<
    const P extends MicroappsListarParams | undefined = undefined,
  >(_p?: P): Promise<PortalResponse<MicroappsListarResultado<P>>> {
    return mockPortalResponse();
  }

  /** Cria um Microapp com fonte Git. */
  criar(_p: {
    nome: string;
    url: string;
    branch: string;
    entrypoint: string;
    user?: string | null;
    secret?: string | null;
    publico?: boolean;
  }): Promise<PortalResponse<PublicacaoMicroapp>> {
    return mockPortalResponse();
  }

  /** Edita a configuração de um Microapp com fonte Git. */
  editar(_p: {
    id_microapp: number;
    nome?: string | null;
    url?: string | null;
    branch?: string | null;
    entrypoint?: string | null;
    user?: string | null;
    secret?: string | null;
  }): Promise<PortalResponse<PublicacaoMicroapp>> {
    return mockPortalResponse();
  }

  /** Consulta impacto ou confirma a exclusão de um Microapp. */
  deletar(p: { id_microapp: number; confirmar_acao?: boolean }): Promise<
    PortalResponse<ExclusaoMicroappResultado>
  > {
    if (!confirmarAcaoValida(p.confirmar_acao)) {
      return Promise.resolve({
        ok: false,
        erro: {
          codigo: "erro_validacao",
          mensagem: "confirmar_acao deve ser booleano.",
          recuperavel: true,
        },
      });
    }
    return mockDeletionResponse();
  }

  /** Publica um ZIP novo ou previamente validado. */
  publicar(
    _p: PublicarMicroappParams,
  ): Promise<PortalResponse<ResultadoPublicacaoMicroapp>> {
    return mockPortalResponse();
  }

  /** Valida um ZIP novo ou uma validação existente sem publicar. */
  validar(
    _p: ValidarMicroappParams,
  ): Promise<PortalResponse<ValidacaoMicroapp>> {
    return mockPortalResponse();
  }

  /** Executa um critério isolado de uma validação sem sinalizar o Microapp. */
  testar_isolado(
    _p: TestarMicroappIsoladoParams,
  ): Promise<PortalResponse<TesteIsoladoMicroapp>> {
    return mockPortalResponse();
  }

  /** Consulta as capacidades disponíveis; não recebe argumentos. */
  capacidades(): Promise<PortalResponse<MicroappCapacidades>> {
    return mockPortalResponse();
  }

  /** Executa de forma síncrona um método TypeScript marcado com `@exposed`. */
  executar(_p: {
    id_microapp: number;
    metodo: string;
    parametros: PortalObject;
    id_robo?: number;
    id_usuario?: string;
  }): Promise<PortalResponse<{ resultado: PortalJsonValue }>> {
    return mockPortalResponse();
  }

  /** Aceita em background um método TypeScript marcado com `@exposed`. */
  executar_async(_p: {
    id_microapp: number;
    metodo: string;
    parametros: PortalObject;
    id_robo?: number;
    id_usuario?: string;
  }): Promise<PortalResponse<{ task_id: string }>> {
    return mockPortalResponse();
  }

  /** Chama uma rota local declarada com `@api`. */
  chamar_api(_p: {
    id_microapp: number;
    path: `/${string}`;
    metodo_http?:
      | "GET"
      | "POST"
      | "PUT"
      | "PATCH"
      | "DELETE"
      | "HEAD"
      | "OPTIONS";
    query?: Record<string, string | string[]>;
    headers?: Record<string, string>;
    body?: PortalJsonValue;
    id_robo?: number;
    id_usuario?: string;
  }): Promise<PortalResponse<MicroappExecucaoApi>> {
    return mockPortalResponse();
  }
}

/** Métricas agregadas de consumo e custo. */
export type BillingMetricas = {
  custo_creditos: number;
  custo_efetivo: number;
  registros: number;
  tokens_entrada: number;
  tokens_saida: number;
};

/** Dimensões disponíveis nos relatórios de billing. */
export type BillingDimensao =
  | "data"
  | "local"
  | "id_robo"
  | "id_usuario"
  | "canal"
  | "nome_microapp"
  | "id_microapp"
  | "tipo_microapp"
  | "id_fluxo"
  | "etapa"
  | "fase_pipeline"
  | "tipo_uso"
  | "modelo";

/** Dimensão de billing diferente do eixo temporal. */
export type BillingDimensaoNaoTemporal = Exclude<BillingDimensao, "data">;
/** Métrica que pode ser agregada ou usada para ordenação. */
export type BillingMetrica = keyof BillingMetricas;
/** Granularidade temporal de uma série de billing. */
export type BillingGranularidade = "hora" | "dia" | "semana" | "mes";

/** Filtros opcionais por dimensão de billing. */
export type BillingFiltros = Partial<
  Record<
    BillingDimensaoNaoTemporal,
    string | number | Array<string | number>
  >
>;

/** Período e conta efetiva de um relatório de billing. */
export type BillingPeriodo = {
  id_conta: number;
  data_inicio: IsoDateTime;
  data_fim: IsoDateTime;
};

/** Resumo agregado de billing para um período. */
export type BillingResumo = BillingPeriodo & BillingMetricas;

/** Saldo atual e modalidade de cobrança da conta. */
export type BillingSaldo = {
  id_conta: number;
  saldo: number;
  modalidade_cobranca: string;
};

/** Valor correspondente a uma dimensão de billing. */
export type BillingValorDimensao<D extends BillingDimensao> = D extends "data"
  ? IsoDateTime
  : D extends "id_robo" | "id_microapp" | "id_fluxo" ? number | null
  : string | null;

/** Grupo de métricas projetado pelas dimensões solicitadas. */
export type BillingGrupo<D extends readonly BillingDimensao[]> =
  & BillingMetricas
  & { [K in D[number]]: BillingValorDimensao<K> }
  & ("id_robo" extends D[number] ? { nome_robo: string | null } : object);

/** Relatório paginado agrupado pelas dimensões solicitadas. */
export type BillingPorDimensao<D extends readonly BillingDimensao[]> =
  & BillingPeriodo
  & {
    dimensoes: D[number][];
    ordenar_por: BillingMetrica;
    itens: BillingGrupo<D>[];
    paginacao: Paginacao;
  };

/** Ponto temporal, opcionalmente quebrado por outra dimensão. */
export type BillingPonto<Q extends BillingDimensaoNaoTemporal | undefined> =
  & BillingMetricas
  & { data: IsoDateTime }
  & (Q extends BillingDimensaoNaoTemporal
    ? { [K in Q]: BillingValorDimensao<K> }
    : object);

/** Série temporal de métricas de billing. */
export type BillingSerieTemporal<
  Q extends BillingDimensaoNaoTemporal | undefined = undefined,
> = BillingPeriodo & {
  granularidade: BillingGranularidade;
  quebrar_por: Q extends BillingDimensaoNaoTemporal ? Q : null;
  fuso_horario: string;
  pontos: BillingPonto<Q>[];
};

/** Dimensões presentes em um registro individual de billing. */
export type BillingRegistroDimensoes = Partial<
  Record<BillingDimensaoNaoTemporal, string | number>
>;

/** Registro individual de consumo e custo. */
export type BillingRegistro = {
  id: number;
  criado_em: IsoDateTime;
  custo_creditos: number;
  custo_efetivo: number;
  tokens_entrada: number;
  tokens_saida: number;
  dimensoes: BillingRegistroDimensoes;
};

/** Página de registros individuais em um período. */
export type BillingRegistros = BillingPeriodo & {
  itens: BillingRegistro[];
  paginacao: Paginacao;
};

/** Ranking administrativo de contas por uma métrica. */
export type BillingRanking = {
  data_inicio: IsoDateTime;
  data_fim: IsoDateTime;
  ordenar_por: BillingMetrica;
  itens: Array<
    BillingMetricas & { id_conta: number; nome_conta: string | null }
  >;
  paginacao: Paginacao;
};

/** Operações anunciadas pelas capacidades de billing. */
export type BillingMetodo =
  | "saldo"
  | "resumo"
  | "por_dimensao"
  | "serie_temporal"
  | "registros"
  | "ranking_contas"
  | "capacidades"
  | "adicionar_creditos";

/** Capacidades e dimensões disponíveis para relatórios de billing. */
export type BillingCapacidades = {
  metodos: BillingMetodo[];
  dimensoes: BillingDimensao[];
  metricas: BillingMetrica[];
  granularidades: BillingGranularidade[];
  fuso_horario_padrao: string;
  por_pagina_maximo: number;
};

/** Consultas de billing e operação administrativa de créditos. */
@wrapper
export class BillingAdapter {
  /** Consulta o saldo da conta efetiva ou autorizada. */
  saldo(_p: { id_conta?: number } = {}): Promise<PortalResponse<BillingSaldo>> {
    return mockPortalResponse();
  }

  /** Consulta métricas agregadas de um período. */
  resumo(_p: {
    data_inicio: IsoDateTime;
    data_fim: IsoDateTime;
    filtros?: BillingFiltros;
    id_conta?: number;
  }): Promise<PortalResponse<BillingResumo>> {
    return mockPortalResponse();
  }

  /** Agrupa métricas pelas dimensões solicitadas. */
  por_dimensao<const D extends readonly BillingDimensao[]>(_p: {
    data_inicio: IsoDateTime;
    data_fim: IsoDateTime;
    dimensoes: D;
    filtros?: BillingFiltros;
    ordenar_por?: BillingMetrica;
    descendente?: boolean;
    pagina?: number;
    por_pagina?: number;
    granularidade?: BillingGranularidade;
    fuso_horario?: string;
    id_conta?: number;
  }): Promise<PortalResponse<BillingPorDimensao<D>>> {
    return mockPortalResponse();
  }

  /** Consulta uma série temporal, com quebra opcional. */
  serie_temporal<
    const Q extends BillingDimensaoNaoTemporal | undefined = undefined,
  >(_p: {
    data_inicio: IsoDateTime;
    data_fim: IsoDateTime;
    granularidade?: BillingGranularidade;
    filtros?: BillingFiltros;
    quebrar_por?: Q;
    fuso_horario?: string;
    id_conta?: number;
  }): Promise<PortalResponse<BillingSerieTemporal<Q>>> {
    return mockPortalResponse();
  }

  /** Lista registros individuais de billing. */
  registros(_p: {
    data_inicio: IsoDateTime;
    data_fim: IsoDateTime;
    filtros?: BillingFiltros;
    pagina?: number;
    por_pagina?: number;
    id_conta?: number;
  }): Promise<PortalResponse<BillingRegistros>> {
    return mockPortalResponse();
  }

  /** Lista o ranking de contas permitido ao administrador. */
  ranking_contas(_p: {
    data_inicio: IsoDateTime;
    data_fim: IsoDateTime;
    ordenar_por?: BillingMetrica;
    pagina?: number;
    por_pagina?: number;
  }): Promise<PortalResponse<BillingRanking>> {
    return mockPortalResponse();
  }

  /** Retorna métodos, dimensões e métricas disponíveis. */
  capacidades(): Promise<PortalResponse<BillingCapacidades>> {
    return mockPortalResponse();
  }

  /** Adiciona créditos quando a conta efetiva possui permissão administrativa. */
  adicionar_creditos(_p: {
    id_conta: number;
    valor: number | string;
    motivo?: string | null;
  }): Promise<
    PortalResponse<{
      id_conta: number;
      valor_adicionado: number;
      saldo_atual: number;
      motivo: string;
    }>
  > {
    return mockPortalResponse();
  }
}

/** Métricas disponíveis no dashboard. */
export type DashboardMetrica =
  | "conversas_total"
  | "conversas_por_dia"
  | "conversas_por_turno"
  | "conversas_por_etapa"
  | "campanha_total"
  | "campanha_por_turno"
  | "campanha_por_etapa";

/** Total simples retornado pelo dashboard. */
export type DashboardTotal = { total: number };
/** Total de conversas em uma data. */
export type DashboardConversasDia = {
  data: string;
  total_conversas: number;
};
/** Total agrupado por turno. */
export type DashboardPorTurno = { total: number; turno: string };
/** Total agrupado por etapa. */
export type DashboardPorEtapa = { total: number; etapa: string };

/** Resultado correspondente à métrica solicitada. */
export type DashboardResultado<M extends DashboardMetrica> = M extends
  "conversas_total" | "campanha_total" ? DashboardTotal
  : M extends "conversas_por_dia" ? DashboardConversasDia[]
  : M extends "conversas_por_turno" | "campanha_por_turno" ? DashboardPorTurno[]
  : M extends "conversas_por_etapa" | "campanha_por_etapa" ? DashboardPorEtapa[]
  : never;

/** Parâmetros discriminados para consultar uma métrica do dashboard. */
export type DashboardConsultarParams<M extends DashboardMetrica> =
  & {
    metrica: M;
    data_inicio: IsoDateTime;
    data_fim: IsoDateTime;
  }
  & (M extends `campanha_${string}` ? {
      id_campanha: number;
      id_robo?: never;
    }
    : {
      id_robo?: number;
      id_campanha?: never;
    });

/** Consultas agregadas do dashboard. */
@wrapper
export class DashboardAdapter {
  /** Consulta a métrica e o período informados. */
  consultar<const M extends DashboardMetrica>(
    _p: DashboardConsultarParams<M>,
  ): Promise<PortalResponse<DashboardResultado<M>>> {
    return mockPortalResponse();
  }
}

/**
 * Catálogo de capacidades seguras da plataforma.
 *
 * Cada chamada retorna um {@link PortalResponse}; use o discriminante `ok` para
 * acessar com segurança o DTO em `dados` ou a falha sanitizada em `erro`.
 */
export class PortalAPI {
  /** Administração de robôs e fluxos. */
  robos: RobosAdapter = new RobosAdapter();
  /** Administração e envio por canais. */
  canais: CanaisAdapter = new CanaisAdapter();
  /** Consultas de conversas e histórico. */
  conversas: ConversasAdapter = new ConversasAdapter();
  /** Administração de campanhas. */
  campanhas: CampanhasAdapter = new CampanhasAdapter();
  /** Administração de integrações. */
  integracoes: IntegracoesAdapter = new IntegracoesAdapter();
  /** Administração de fontes de dados. */
  fontes_dados: FontesDadosAdapter = new FontesDadosAdapter();
  /** Operações de bancos de conhecimento. */
  banco_conhecimentos: BancoConhecimentosAdapter =
    new BancoConhecimentosAdapter();
  /** Administração, publicação e execução de Microapps. */
  microapps: MicroappsAdapter = new MicroappsAdapter();
  /** Consultas agregadas do dashboard. */
  dashboard: DashboardAdapter = new DashboardAdapter();
  /** Estado estruturado de usuário. */
  infos_user: InfosUserAdapter = new InfosUserAdapter();
  /** Estado textual de usuário. */
  vars_user: VarsUserAdapter = new VarsUserAdapter();
  /** Estado estruturado de robô. */
  infos_robo: InfosRoboAdapter = new InfosRoboAdapter();
  /** Estado estruturado de conta. */
  infos_conta: InfosContaAdapter = new InfosContaAdapter();
  /** Controle de follow-up. */
  follow_up: FollowUpAdapter = new FollowUpAdapter();
  /** Consultas e operações autorizadas de billing. */
  billing: BillingAdapter = new BillingAdapter();
}
