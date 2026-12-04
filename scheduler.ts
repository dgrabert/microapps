import { wrapper, wrapperPreflight } from "./decorators.ts";
import schedulerCorpusJson from "./scheduler.cron_corpus.json" with {
  type: "json",
};

/** Valor JSON primitivo aceito pelo Scheduler. */
export type JsonPrimitive = string | number | boolean | null;
/** Valor JSON estrito aceito em parâmetros, metadados e resultados. */
export type JsonValue =
  | JsonPrimitive
  | JsonValue[]
  | { [key: string]: JsonValue };
/** Objeto composto exclusivamente por valores JSON estritos. */
export type JsonObject = { [key: string]: JsonValue };

/** Estratégias que executam um método concreto do Microapp. */
export type EstrategiaTarefa = "metodo_direto" | "metodo_pipeline";
/** Estratégias públicas suportadas pelo Scheduler. */
export type EstrategiaScheduler = EstrategiaTarefa | "receita_pipeline";

/** Configuração de uma execução única futura. */
export type AgendamentoOneShot = {
  execution_date: string;
  cron?: never;
  timezone?: never;
  fim?: never;
};

/** Configuração de uma recorrência cron com timezone IANA. */
export type AgendamentoCron = {
  execution_date?: never;
  cron: string;
  timezone: string;
  fim?: string;
};

/** Escolha exclusiva entre execução única e cron. */
export type ConfiguracaoAgendamento = AgendamentoOneShot | AgendamentoCron;

/** Canais compatíveis com a rota de entrega agendada. */
export type CanalReceita =
  | "whatsapp"
  | "whatsapp_no"
  | "telegram"
  | "chatwoot";
/** Identificador de thread ou mensagem aceito na rota. */
export type IdentificadorContextoEntrega = string | number;
/** Contexto opcional de grupo, thread e resposta. */
export type ContextoRotaEntrega = {
  id_grupo?: string;
  message_thread_id?: IdentificadorContextoEntrega;
  reply_to_message_id?: IdentificadorContextoEntrega;
};
/** Rota para canais que não usam inbox e conversa do Chatwoot. */
export type RotaEntregaComum = JsonObject & ContextoRotaEntrega & {
  canal: Exclude<CanalReceita, "chatwoot">;
  id_interface: string;
  inbox_id?: never;
  conversation_id?: never;
};

/** Rota completa para uma conversa do Chatwoot. */
export type RotaEntregaChatwoot = JsonObject & ContextoRotaEntrega & {
  canal: "chatwoot";
  id_interface: string;
  inbox_id: string | number;
  conversation_id: string | number;
};

/** Rota validada e congelada para uma ocorrência. */
export type RotaEntregaScheduler = RotaEntregaComum | RotaEntregaChatwoot;

/** Campos comuns dos metadados de entrega. */
export type MetadadosEntregaBase = JsonObject & {
  rota: RotaEntregaScheduler;
  canal?: CanalReceita;
  id_interface?: string;
  message_thread_id?: IdentificadorContextoEntrega;
  reply_to_message_id?: IdentificadorContextoEntrega;
};

/** Entrega destinada a uma conversa privada. */
export type MetadadosEntregaPrivada = MetadadosEntregaBase & {
  destino: "privado";
  id_grupo?: string;
};

/** Entrega destinada ao grupo que originou o agendamento. */
export type MetadadosEntregaMesmaConversa =
  & MetadadosEntregaBase
  & (
    | {
      destino: "mesma_conversa";
      id_grupo: string;
    }
    | {
      destino: "mesma_conversa";
      id_grupo?: never;
      rota: RotaEntregaScheduler & { id_grupo: string };
    }
  );

/** Metadados discriminados que definem o destino da entrega. */
export type MetadadosEntrega =
  | MetadadosEntregaPrivada
  | MetadadosEntregaMesmaConversa;

/** Metadados de entrega de uma execução com pipeline. */
export type MetadadosPipeline = MetadadosEntrega;
/** Metadados de entrega de uma receita executada pela pipeline. */
export type MetadadosReceita = MetadadosEntrega;

/** Campos comuns ao agendamento de métodos concretos. */
export type CamposComunsAgendamento = {
  method_name: string;
  parametros: JsonObject;
};

/** Parâmetros discriminados para agendar um método. */
export type AgendarTarefaParams =
  & (
    | (CamposComunsAgendamento & {
      estrategia: "metodo_direto";
      contexto_execucao?: never;
      metadados: MetadadosEntrega;
    })
    | (CamposComunsAgendamento & {
      estrategia: "metodo_pipeline";
      contexto_execucao: string;
      metadados: MetadadosPipeline;
    })
  )
  & ConfiguracaoAgendamento;

/** Parâmetros para agendar uma receita executada pela pipeline. */
export type AgendarReceitaParams =
  & {
    receita: string;
    metadados: MetadadosReceita;
  }
  & ConfiguracaoAgendamento;

/** Campos comuns disponíveis na edição de uma definição. */
export type EditarTarefaCamposComuns = {
  schedule_id: string;
  parametros?: JsonObject;
  contexto_execucao?: string;
  receita?: string;
  metadados?: MetadadosEntrega;
};

/** Edição que preserva a configuração temporal atual. */
export type EditarSemAgenda = {
  execution_date?: never;
  cron?: never;
  timezone?: never;
  fim?: never;
};

/** Edição da data de uma execução única. */
export type EditarOneShot = {
  execution_date: string;
  cron?: never;
  timezone?: never;
  fim?: never;
};

/** Edição dos campos de uma recorrência cron. */
export type EditarCron = {
  execution_date?: never;
  cron?: string;
  timezone?: string;
  fim?: string;
};

/** Parâmetros válidos para editar uma definição futura. */
export type EditarTarefaParams =
  & EditarTarefaCamposComuns
  & (EditarSemAgenda | EditarOneShot | EditarCron);

/** Paginação obrigatória das listagens do Scheduler. */
export type PaginacaoSchedulerParams = {
  pagina: number;
  limite: number;
};

/** Parâmetros da listagem de definições. */
export type ListarTarefasParams = PaginacaoSchedulerParams;

/** Parâmetros da listagem de ocorrências de uma definição. */
export type ListarExecucoesParams = PaginacaoSchedulerParams & {
  schedule_id: string;
};

/** Campos comuns a todas as definições do Scheduler. */
export type DefinicaoComum = {
  schedule_id: string;
  proxima_execucao: string;
  metadados: MetadadosEntrega;
};

/** Definição que executa um método sem nova rodada da LLM. */
export type DefinicaoMetodoDireto = DefinicaoComum & {
  estrategia: "metodo_direto";
  metodo: string;
  parametros: JsonObject;
  contexto_execucao?: never;
  receita?: never;
};

/** Definição que devolve o resultado de um método à pipeline. */
export type DefinicaoMetodoPipeline = DefinicaoComum & {
  estrategia: "metodo_pipeline";
  metodo: string;
  parametros: JsonObject;
  contexto_execucao: string;
  receita?: never;
};

/** Definição que entrega uma receita à pipeline. */
export type DefinicaoReceitaPipeline = DefinicaoComum & {
  estrategia: "receita_pipeline";
  receita: string;
  metodo?: never;
  parametros?: never;
  contexto_execucao?: never;
};

/** Campos temporais materializados de uma definição única. */
export type DefinicaoOneShot = {
  execution_date: string;
  cron?: never;
  timezone?: never;
  fim?: never;
};

/** Campos temporais materializados de uma definição recorrente. */
export type DefinicaoCron = {
  execution_date?: never;
  cron: string;
  timezone: string;
  fim?: string;
};

/** Definição pública discriminada por estratégia e tipo temporal. */
export type DefinicaoTarefa =
  & (
    | DefinicaoMetodoDireto
    | DefinicaoMetodoPipeline
    | DefinicaoReceitaPipeline
  )
  & (DefinicaoOneShot | DefinicaoCron);

/** Identidade e horário da ocorrência em execução. */
export type ContextoExecucao = {
  schedule_id: string;
  execution_id: string;
  scheduled_for: string;
  attempt: number;
  idempotency_key: string;
};

/** Estados anteriores ao início do código do Microapp. */
export type StatusExecucaoPendente =
  | "pending_dispatch"
  | "pending"
  | "claimed";
/** Estados terminais de uma ocorrência. */
export type StatusExecucaoTerminal =
  | "succeeded"
  | "failed"
  | "uncertain"
  | "cancelled";
/** Todos os estados públicos de uma ocorrência. */
export type StatusExecucao =
  | StatusExecucaoPendente
  | "executing"
  | StatusExecucaoTerminal;

/** Campos comuns a todas as ocorrências. */
export type ExecucaoComum = ContextoExecucao & {
  estrategia: EstrategiaScheduler;
};

/** Ocorrência ainda não iniciada. */
export type ExecucaoPendente = ExecucaoComum & {
  status: StatusExecucaoPendente;
  resultado: null;
  erro_codigo?: never;
  erro_resumo?: never;
  started_at?: never;
  finished_at?: never;
};

/** Ocorrência cujo código já começou a executar. */
export type ExecucaoEmAndamento = ExecucaoComum & {
  status: "executing";
  resultado: null;
  erro_codigo?: never;
  erro_resumo?: never;
  started_at: string;
  finished_at?: never;
};

/** Ocorrência concluída com sucesso técnico. */
export type ExecucaoConcluida = ExecucaoComum & {
  status: "succeeded";
  resultado: JsonValue;
  erro_codigo?: never;
  erro_resumo?: never;
  started_at: string;
  finished_at: string;
};

/** Ocorrência que falhou ou terminou com resultado incerto. */
export type ExecucaoComFalha = ExecucaoComum & {
  status: "failed" | "uncertain";
  resultado: JsonValue;
  erro_codigo: string;
  erro_resumo: string;
  started_at?: string;
  finished_at: string;
};

/** Ocorrência cancelada antes de iniciar. */
export type ExecucaoCancelada = ExecucaoComum & {
  status: "cancelled";
  resultado: null;
  erro_codigo?: never;
  erro_resumo?: never;
  started_at?: never;
  finished_at: string;
};

/** Ocorrência discriminada pelo campo `status`. */
export type ExecucaoTarefa =
  | ExecucaoPendente
  | ExecucaoEmAndamento
  | ExecucaoConcluida
  | ExecucaoComFalha
  | ExecucaoCancelada;

/** Falha funcional sanitizada de uma operação do Scheduler. */
export type FalhaScheduler = {
  success: false;
  data?: never;
  error: string;
};

/** Resultado discriminado de uma mutação do Scheduler. */
export type ResultadoScheduler<T> =
  | {
    success: true;
    data: T;
    error?: never;
  }
  | FalhaScheduler;

/** Resposta da criação de uma definição. */
export type RespostaAgendamento = ResultadoScheduler<{
  schedule_id: string;
  proxima_execucao: string;
}>;

/** Resposta da edição de uma definição. */
export type RespostaEdicaoTarefa = ResultadoScheduler<{
  schedule_id: string;
  proxima_execucao: string;
}>;

/** Resposta idempotente do cancelamento de uma definição. */
export type RespostaCancelamentoTarefa = ResultadoScheduler<{
  schedule_id: string;
}>;

/** Definições retornadas ou uma falha funcional. */
export type RespostaListagemTarefas = DefinicaoTarefa[] | FalhaScheduler;
/** Ocorrências retornadas ou uma falha funcional. */
export type RespostaListagemExecucoes = ExecucaoTarefa[] | FalhaScheduler;
/** Contexto atual, ausência de ocorrência ou falha funcional. */
export type RespostaContextoExecucao = ContextoExecucao | null | FalhaScheduler;

/** Vetor autoritativo de cron usado para provar paridade do mock. */
export type SchedulerCronCorpusCase = {
  cron: string;
  timezone: string;
  timezone_canonical?: string;
  depois_de: string;
  fim?: string | null;
  proxima_execucao: string | null;
  erro?: string;
};

/** Identidade e hashes do corpus autoritativo de timezones. */
export type SchedulerTimezoneCorpus = {
  contract_version: number;
  tzdata_package_version: string;
  tzdb_version: string;
  aliases_sha256: string;
  names_sha256: string;
  tzif_sha256: string;
  aliases: Readonly<Record<string, string>>;
  names: readonly string[];
};

/** Corpus versionado do contrato temporal do Scheduler. */
export type SchedulerCorpus = {
  version: number;
  authority: string;
  cases_sha256: string;
  timezones: SchedulerTimezoneCorpus;
  cases: readonly SchedulerCronCorpusCase[];
};

/** Limites operacionais reproduzidos pelo mock; zero significa ilimitado. */
export type SchedulerMockLimites = {
  definicoes_ativas: number;
  criacoes_por_minuto: number;
};

/** Funções determinísticas para validar o orçamento de tokens no mock. */
export type SchedulerMockModeloConfig = {
  capacidade_entrada_disponivel_tokens: () => number;
  contar_tokens: (texto: string) => number;
};

/** Chamada materializada entregue ao executor interno de testes. */
export type SchedulerMockInvocacao = {
  definicao: DefinicaoTarefa;
  contexto: ContextoExecucao;
};

/** Resultado produzido pelo executor interno de testes. */
export type SchedulerMockResultado =
  | { status: "succeeded"; resultado: JsonValue }
  | {
    status: "failed" | "uncertain";
    resultado?: JsonValue;
    erro_codigo: string;
    erro_resumo: string;
  };

/** Configuração pública do mock do Scheduler. */
export type SchedulerMockConfig = {
  agora?: () => Date;
  gerar_uuid?: () => string;
  modelo?: SchedulerMockModeloConfig;
  limites?: Partial<SchedulerMockLimites>;
  validar_rota?: (metadados: Readonly<MetadadosEntrega>) => boolean;
};

type SchedulerMockTestConfig = SchedulerMockConfig & {
  executar?: (
    chamada: SchedulerMockInvocacao,
  ) => SchedulerMockResultado | Promise<SchedulerMockResultado>;
};

/** @internal Contadores do processamento controlado pela suíte. */
export type SchedulerMockProcessamento = {
  materializadas: number;
  executadas: number;
};

const MAX_METHOD_NAME_CHARS = 200;
const MAX_PARAMETERS_JSON_BYTES = 256 * 1024;
const MAX_METADATA_JSON_BYTES = 128 * 1024;
const MAX_RESULT_JSON_BYTES = 64 * 1024;
const MAX_ERROR_BYTES = 64 * 1024;
const MAX_JSON_DEPTH = 100;
const TEXT_BUDGET_RATIO = 0.2;
const SCHEDULER_CORPUS = schedulerCorpusJson as SchedulerCorpus;
const EXPECTED_TIMEZONE_CONTRACT_VERSION = 1;
const EXPECTED_TZDATA_PACKAGE_VERSION = "2024.2";
const EXPECTED_TZDB_VERSION = "2024b";
const EXPECTED_TIMEZONE_ALIASES_SHA256 =
  "93a02caffe3809cb3b4a97ca14724a1075ed6a861b5214094afaa85fee15462c";
const EXPECTED_TIMEZONE_NAMES_SHA256 =
  "907fded12ea345f142266b3d98f0cbe42b7d4807e7a24ad0edf353ed74d22c40";
const EXPECTED_TIMEZONE_TZIF_SHA256 =
  "bc2cfe1117cf79aa15ee29c20d233650e3499db5757f5569dea53ac5c27a9634";
const EXPECTED_SCHEDULER_CASES_SHA256 =
  "37213f3ffe869cbb7c87332f7a85be0b84350ac1f66b18cd5c3afb9931213e7a";

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(
    new Uint8Array(digest),
    (byte) => byte.toString(16).padStart(2, "0"),
  ).join("");
}

async function validarContratoTimezone(): Promise<void> {
  const timezone = SCHEDULER_CORPUS.timezones;
  const aliases = Object.fromEntries(
    Object.entries(timezone.aliases).sort(([left], [right]) =>
      left < right ? -1 : left > right ? 1 : 0
    ),
  );
  const names = [...timezone.names].sort();
  const aliasesSha256 = await sha256Hex(JSON.stringify(aliases));
  const namesSha256 = await sha256Hex(JSON.stringify(names));
  const casesSha256 = await sha256Hex(JSON.stringify(SCHEDULER_CORPUS.cases));
  if (
    timezone.contract_version !== EXPECTED_TIMEZONE_CONTRACT_VERSION ||
    timezone.tzdata_package_version !== EXPECTED_TZDATA_PACKAGE_VERSION ||
    timezone.tzdb_version !== EXPECTED_TZDB_VERSION ||
    timezone.aliases_sha256 !== EXPECTED_TIMEZONE_ALIASES_SHA256 ||
    timezone.names_sha256 !== EXPECTED_TIMEZONE_NAMES_SHA256 ||
    timezone.tzif_sha256 !== EXPECTED_TIMEZONE_TZIF_SHA256 ||
    SCHEDULER_CORPUS.cases_sha256 !== EXPECTED_SCHEDULER_CASES_SHA256 ||
    aliasesSha256 !== timezone.aliases_sha256 ||
    namesSha256 !== timezone.names_sha256 ||
    casesSha256 !== SCHEDULER_CORPUS.cases_sha256 ||
    names.length === 0
  ) {
    throw new TypeError("Corpus de timezones do Scheduler esta divergente.");
  }
}

await validarContratoTimezone();
const TIMEZONE_ALIASES = new Map(
  Object.entries(SCHEDULER_CORPUS.timezones.aliases),
);
const TIMEZONE_NAMES = new Set(SCHEDULER_CORPUS.timezones.names);

const ACTIVE_EXECUTION_STATUSES = new Set<StatusExecucao>([
  "pending_dispatch",
  "pending",
  "claimed",
  "executing",
]);

const CANCELLABLE_EXECUTION_STATUSES = new Set<StatusExecucao>([
  "pending_dispatch",
  "pending",
  "claimed",
]);

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const INTERNAL_ERROR_RE =
  /(?:traceback|stack\s*:|database|driver|\bsql[a-z_]*\b|\bselect\b|\binsert\b|\bupdate\b|\bdelete\b|\bfrom\b|\bwhere\b|constraint|password|secret|api[_-]?key|authorization)/i;
const PROCESSAR_MOCK_TEST = Symbol("scheduler.processar-mock-test");

class SchedulerValidationError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

type IsoNormalizado = {
  texto: string;
  micros: bigint;
};

type AgendaNormalizada =
  | {
    execution_date: string;
    proxima_execucao: string;
  }
  | {
    cron: string;
    timezone: string;
    fim?: string;
    proxima_execucao: string;
  };

type JsonNormalizado<T extends JsonValue = JsonValue> = {
  valor: T;
  canonico: string;
  bytes: number;
};

type CronCorpusResultado = {
  proxima_execucao: string | null;
  erro?: string;
};

function falha(error: string): FalhaScheduler {
  return { success: false, error };
}

function mensagemErro(error: unknown): string {
  return error instanceof Error ? error.message : "Agendamento invalido.";
}

function registroValido(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function possuiCampo(value: Record<string, unknown>, campo: string): boolean {
  return Object.hasOwn(value, campo) && value[campo] !== undefined;
}

function validarCampos(
  value: unknown,
  permitidos: readonly string[],
): asserts value is Record<string, unknown> {
  if (!registroValido(value)) {
    throw new SchedulerValidationError("Parametros deve ser um objeto.");
  }
  const desconhecidos = Object.keys(value).filter((campo) =>
    value[campo] !== undefined && !permitidos.includes(campo)
  );
  if (desconhecidos.length > 0) {
    throw new SchedulerValidationError(
      `Campos desconhecidos: ${desconhecidos.sort().join(", ")}.`,
    );
  }
  const nulos = Object.keys(value).filter((campo) => value[campo] === null);
  if (nulos.length > 0) {
    throw new SchedulerValidationError(
      `Campos nao aceitam null: ${nulos.sort().join(", ")}.`,
    );
  }
}

function idRotaPositivo(value: unknown, field: string): string {
  const text = typeof value === "string" ? value.trim() : String(value ?? "");
  if (!/^\d+$/.test(text) || BigInt(text) <= 0n) {
    throw new SchedulerValidationError(
      `Agendamento Chatwoot exige ${field} valido.`,
    );
  }
  return BigInt(text).toString();
}

function validarMetadadosEntrega(
  metadados: MetadadosEntrega,
): void {
  if (!registroValido(metadados.rota)) {
    throw new SchedulerValidationError(
      "Todas as estrategias exigem destino e rota de entrega validos.",
    );
  }
  const originalRoute = metadados.rota;
  const channel = String(originalRoute.canal ?? "").trim().toLowerCase();
  const interfaceId = String(originalRoute.id_interface ?? "").trim();
  if (
    !["privado", "mesma_conversa"].includes(metadados.destino) ||
    ![
      "whatsapp",
      "whatsapp_no",
      "telegram",
      "chatwoot",
    ].includes(channel) ||
    !interfaceId
  ) {
    throw new SchedulerValidationError(
      "Todas as estrategias exigem destino e rota de entrega validos.",
    );
  }
  const route: JsonObject = {
    canal: channel,
    id_interface: interfaceId,
  };
  if (channel === "chatwoot") {
    for (const field of ["inbox_id", "conversation_id"] as const) {
      const values = [originalRoute[field], metadados[field]]
        .filter((value) => value !== undefined && value !== null)
        .map((value) => idRotaPositivo(value, field));
      if (new Set(values).size !== 1) {
        throw new SchedulerValidationError(
          `Agendamento Chatwoot exige ${field} unico na rota.`,
        );
      }
      route[field] = values[0];
    }
  }

  for (const field of ["canal", "id_interface"] as const) {
    const legacyValue = metadados[field];
    if (legacyValue === undefined || legacyValue === null) continue;
    const normalized = field === "canal"
      ? String(legacyValue).trim().toLowerCase()
      : String(legacyValue).trim();
    if (normalized !== route[field]) {
      throw new SchedulerValidationError(
        `Metadados de entrega possuem ${field} conflitante com a rota.`,
      );
    }
    if (field === "canal") {
      metadados.canal = channel as CanalReceita;
    } else {
      metadados.id_interface = interfaceId;
    }
  }

  for (
    const field of [
      "id_grupo",
      "message_thread_id",
      "reply_to_message_id",
    ] as const
  ) {
    const values = [metadados[field], originalRoute[field]]
      .filter((value) => value !== undefined && value !== null)
      .map((value) => String(value).trim())
      .filter(Boolean);
    const uniqueValues = new Set(values);
    if (uniqueValues.size > 1) {
      throw new SchedulerValidationError(
        `Metadados de entrega possuem ${field} conflitante com a rota.`,
      );
    }
    if (uniqueValues.size === 1) {
      const normalized = uniqueValues.values().next().value as string;
      route[field] = normalized;
      if (
        field === "id_grupo" || field === "reply_to_message_id" ||
        Object.hasOwn(metadados, field)
      ) {
        metadados[field] = normalized;
      }
    }
  }

  if (metadados.destino === "mesma_conversa" && !route.id_grupo) {
    throw new SchedulerValidationError(
      "Agendamento em grupo exige id_grupo.",
    );
  }
  metadados.rota = route as RotaEntregaScheduler;
}

function validarUnicode(value: string): void {
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    if (code === 0) {
      throw new SchedulerValidationError("JSON nao aceita o caractere NUL.");
    }
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (Number.isNaN(next) || next < 0xdc00 || next > 0xdfff) {
        throw new SchedulerValidationError("JSON contem Unicode invalido.");
      }
      index++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      throw new SchedulerValidationError("JSON contem Unicode invalido.");
    }
  }
}

function serializarJsonEstrito(
  value: unknown,
  depth = 0,
  ancestors = new WeakSet<object>(),
): string {
  if (depth > MAX_JSON_DEPTH) {
    throw new SchedulerValidationError("JSON excede a profundidade permitida.");
  }
  if (value === null) return "null";
  if (typeof value === "string") {
    validarUnicode(value);
    return JSON.stringify(value);
  }
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new SchedulerValidationError("JSON contem numero nao finito.");
    }
    return JSON.stringify(value);
  }
  if (typeof value !== "object") {
    throw new SchedulerValidationError("JSON contem valor nao suportado.");
  }
  if (ancestors.has(value)) {
    throw new SchedulerValidationError("JSON nao aceita referencias ciclicas.");
  }

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      const enumerableKeys = Object.keys(value);
      if (
        enumerableKeys.some((key) => !/^(0|[1-9]\d*)$/.test(key)) ||
        enumerableKeys.length !== value.length
      ) {
        throw new SchedulerValidationError(
          "JSON nao aceita arrays esparsos ou com propriedades extras.",
        );
      }
      const itens: string[] = [];
      for (let index = 0; index < value.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(
          value,
          String(index),
        );
        if (!descriptor || !("value" in descriptor)) {
          throw new SchedulerValidationError("JSON nao aceita getters.");
        }
        itens.push(
          serializarJsonEstrito(descriptor.value, depth + 1, ancestors),
        );
      }
      return `[${itens.join(",")}]`;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new SchedulerValidationError(
        "JSON deve usar somente objetos simples.",
      );
    }
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.some((key) => typeof key !== "string")) {
      throw new SchedulerValidationError("JSON nao aceita chaves Symbol.");
    }
    const keys = (ownKeys as string[]).sort();
    const propriedades: string[] = [];
    for (const key of keys) {
      validarUnicode(key);
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor?.enumerable || !("value" in descriptor)) {
        throw new SchedulerValidationError(
          "JSON nao aceita propriedades ocultas ou getters.",
        );
      }
      propriedades.push(
        `${JSON.stringify(key)}:${
          serializarJsonEstrito(
            descriptor.value,
            depth + 1,
            ancestors,
          )
        }`,
      );
    }
    return `{${propriedades.join(",")}}`;
  } finally {
    ancestors.delete(value);
  }
}

function normalizarJson<T extends JsonValue>(
  value: unknown,
  campo: string,
  limite: number,
  exigirObjeto: boolean,
): JsonNormalizado<T> {
  if (exigirObjeto && !registroValido(value)) {
    throw new SchedulerValidationError(`${campo} deve ser um objeto.`);
  }
  let canonico: string;
  try {
    canonico = serializarJsonEstrito(value);
  } catch (error) {
    if (error instanceof SchedulerValidationError) {
      throw new SchedulerValidationError(
        `${campo} deve conter somente valores JSON validos: ${error.message}`,
        "invalid_json",
      );
    }
    throw error;
  }
  const bytes = new TextEncoder().encode(canonico).length;
  if (bytes > limite) {
    throw new SchedulerValidationError(
      `${campo} excede o limite permitido.`,
      "json_too_large",
    );
  }
  return {
    valor: JSON.parse(canonico) as T,
    canonico,
    bytes,
  };
}

function floorDiv(value: bigint, divisor: bigint): bigint {
  const quotient = value / divisor;
  const remainder = value % divisor;
  return remainder < 0n ? quotient - 1n : quotient;
}

function normalizarIso(value: unknown, campo: string): IsoNormalizado {
  if (typeof value !== "string" || !value.trim()) {
    throw new SchedulerValidationError(
      `${campo} deve ser uma data ISO valida.`,
    );
  }
  const normalized = value.trim();
  const match =
    /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,6}))?)?(?:(Z|z)|([+-])(\d{2}):(\d{2}))$/
      .exec(normalized);
  if (!match) {
    throw new SchedulerValidationError(
      `${campo} deve ser uma data ISO valida com timezone explicito (Z ou +/-HH:MM).`,
    );
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] ?? 0);
  const fraction = match[7] ?? "";
  const offsetHour = Number(match[10] ?? 0);
  const offsetMinute = Number(match[11] ?? 0);
  const calendar = new Date(0);
  calendar.setUTCFullYear(year, month, 0);
  calendar.setUTCHours(0, 0, 0, 0);
  const lastDay = calendar.getUTCDate();
  if (
    year < 1 || month < 1 || month > 12 || day < 1 || day > lastDay ||
    hour > 23 || minute > 59 || second > 59 || offsetHour > 23 ||
    offsetMinute > 59
  ) {
    throw new SchedulerValidationError(
      `${campo} deve ser uma data ISO valida.`,
    );
  }

  const local = new Date(0);
  local.setUTCFullYear(year, month - 1, day);
  local.setUTCHours(hour, minute, second, 0);
  if (
    local.getUTCFullYear() !== year || local.getUTCMonth() !== month - 1 ||
    local.getUTCDate() !== day || local.getUTCHours() !== hour ||
    local.getUTCMinutes() !== minute || local.getUTCSeconds() !== second
  ) {
    throw new SchedulerValidationError(
      `${campo} deve ser uma data ISO valida.`,
    );
  }

  const offset = match[8]
    ? 0
    : (offsetHour * 60 + offsetMinute) * (match[9] === "+" ? 1 : -1);
  const fractionMicros = BigInt((fraction + "000000").slice(0, 6));
  const micros = BigInt(local.getTime()) * 1000n + fractionMicros -
    BigInt(offset) * 60n * 1_000_000n;
  const epochSecond = floorDiv(micros, 1_000_000n);
  const utc = new Date(Number(epochSecond * 1000n));
  if (!Number.isFinite(utc.getTime())) {
    throw new SchedulerValidationError(
      `${campo} deve ser uma data ISO valida.`,
    );
  }
  const iso = utc.toISOString();
  if (!/^\d{4}-/.test(iso)) {
    throw new SchedulerValidationError(
      `${campo} deve estar entre os anos 0001 e 9999.`,
    );
  }
  const outputFraction = fraction ? `.${fraction}` : "";
  return {
    texto: `${iso.slice(0, 19)}${outputFraction}+00:00`,
    micros,
  };
}

function isoDaData(value: Date, campo = "data atual"): IsoNormalizado {
  if (!(value instanceof Date) || !Number.isFinite(value.getTime())) {
    throw new SchedulerValidationError(`${campo} deve ser uma data valida.`);
  }
  const iso = value.toISOString();
  return normalizarIso(
    iso.endsWith(".000Z") ? `${iso.slice(0, -5)}Z` : iso,
    campo,
  );
}

function normalizarCron(value: unknown): string {
  if (typeof value !== "string") {
    throw new SchedulerValidationError("cron deve ser uma string.");
  }
  const normalized = value.trim().split(/\s+/).join(" ");
  if (!normalized) {
    throw new SchedulerValidationError("Cron deve ser uma expressão válida.");
  }
  return normalized;
}

function normalizarTimezone(value: unknown): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new SchedulerValidationError(
      "Timezone deve ser um fuso IANA válido.",
    );
  }
  let normalized = value.trim();
  const visited = new Set<string>();
  while (TIMEZONE_ALIASES.has(normalized)) {
    if (visited.has(normalized)) {
      throw new SchedulerValidationError(
        "Corpus de timezones contem ciclo de aliases.",
      );
    }
    visited.add(normalized);
    normalized = TIMEZONE_ALIASES.get(normalized)!;
  }
  if (!TIMEZONE_NAMES.has(normalized)) {
    throw new SchedulerValidationError(
      "Timezone deve ser um fuso IANA válido.",
    );
  }
  return normalized;
}

function chaveCron(
  cron: string,
  timezone: string,
  depoisDe: bigint,
  fim: bigint | null,
): string {
  return JSON.stringify([
    cron,
    timezone,
    depoisDe.toString(),
    fim?.toString() ?? null,
  ]);
}

function validarPaginacao(p: Record<string, unknown>): void {
  if (
    typeof p.pagina !== "number" || !Number.isInteger(p.pagina) ||
    p.pagina < 1
  ) {
    throw new SchedulerValidationError(
      "pagina deve ser um inteiro maior ou igual a 1.",
    );
  }
  if (
    typeof p.limite !== "number" || !Number.isInteger(p.limite) ||
    p.limite < 1 || p.limite > 100
  ) {
    throw new SchedulerValidationError(
      "limite deve ser um inteiro entre 1 e 100.",
    );
  }
}

function paginar<T>(itens: T[], p: PaginacaoSchedulerParams): T[] {
  const inicio = (p.pagina - 1) * p.limite;
  return itens.slice(inicio, inicio + p.limite);
}

function clonar<T>(value: T): T {
  return structuredClone(value);
}

function truncarUtf8(value: string, limite: number, sufixo: string): string {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(value);
  if (bytes.length <= limite) return value;
  const suffixBytes = encoder.encode(sufixo);
  const maxContent = Math.max(0, limite - suffixBytes.length);
  let end = maxContent;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  while (end > 0) {
    try {
      return `${decoder.decode(bytes.slice(0, end)).trimEnd()}${sufixo}`;
    } catch {
      end--;
    }
  }
  return sufixo.slice(0, limite);
}

function sanitizarErro(value: unknown): string {
  const text = String(value ?? "").replaceAll("\0", " ").trim();
  if (!text || INTERNAL_ERROR_RE.test(text)) {
    return "A execucao falhou. Consulte os registros internos para mais detalhes.";
  }
  return truncarUtf8(text, MAX_ERROR_BYTES, " [truncado]");
}

function normalizarCodigoErro(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const normalized = value.trim();
  return /^[a-z0-9_]{1,100}$/.test(normalized) ? normalized : fallback;
}

/**
 * Operações públicas do Scheduler para definições e ocorrências.
 *
 * O Scheduler aceita métodos concretos declarados pela classe do Microapp,
 * independentemente de decorators. Agendabilidade não concede exposição por
 * HTTP, PortalAPI ou AI Function.
 */
@wrapper
export class SchedulerMetodos {
  /** @internal Definições mantidas pelo mock local. */
  _tarefas: DefinicaoTarefa[] = [];
  /** @internal Ocorrências mantidas pelo mock local. */
  _execucoes: ExecucaoTarefa[] = [];
  /** @internal Contexto da ocorrência simulada atual. */
  _contexto_execucao: ContextoExecucao | null = null;
  /** @internal Identificadores cancelados no mock local. */
  _canceladas: Set<string> = new Set<string>();
  /** @internal Relógio configurável do mock. */
  _agora: () => Date;

  private readonly _gerarUuid: () => string;
  private readonly _cronCorpus = new Map<string, CronCorpusResultado>();
  private readonly _modelo?: SchedulerMockModeloConfig;
  private readonly _limites: SchedulerMockLimites;
  private readonly _validarRota?: SchedulerMockConfig["validar_rota"];
  private readonly _executar?: SchedulerMockTestConfig["executar"];
  private readonly _criacoes: number[] = [];
  private readonly _canceladasPorMetodo = new Map<string, string>();
  private readonly _snapshots = new Map<string, DefinicaoTarefa>();
  private readonly _uuids = new Set<string>();
  private _processando = false;

  /** @internal Valida os argumentos antes de atravessar a bridge. */
  [wrapperPreflight()](method: string, params: unknown): void {
    if (params === undefined) return;
    serializarJsonEstrito(params);
    if (!registroValido(params)) return;

    if (method === "agenda_tarefa" || method === "agenda_receita") {
      if (!registroValido(params.metadados)) {
        throw new SchedulerValidationError(
          "Todas as estrategias exigem metadados de entrega.",
        );
      }
      validarMetadadosEntrega(clonar(params.metadados) as MetadadosEntrega);
    } else if (method === "editar_tarefa" && possuiCampo(params, "metadados")) {
      if (!registroValido(params.metadados)) {
        throw new SchedulerValidationError("metadados deve ser um objeto.");
      }
      validarMetadadosEntrega(clonar(params.metadados) as MetadadosEntrega);
    }

    if (possuiCampo(params, "timezone")) {
      normalizarTimezone(params.timezone);
    }
    if (
      method === "agenda_tarefa" || method === "agenda_receita" ||
      method === "editar_tarefa"
    ) {
      for (const campo of ["execution_date", "fim"] as const) {
        if (possuiCampo(params, campo)) {
          normalizarIso(params[campo], campo);
        }
      }
    }
  }

  /** Cria o wrapper, opcionalmente com dependências determinísticas do mock. */
  constructor(config: SchedulerMockConfig = {}) {
    const testConfig = config as SchedulerMockTestConfig;
    this._agora = config.agora ?? (() => new Date());
    this._gerarUuid = config.gerar_uuid ?? (() => crypto.randomUUID());
    this._modelo = config.modelo;
    this._validarRota = config.validar_rota;
    this._executar = testConfig.executar;
    this._limites = {
      definicoes_ativas: config.limites?.definicoes_ativas ?? 0,
      criacoes_por_minuto: config.limites?.criacoes_por_minuto ?? 0,
    };
    for (const [campo, value] of Object.entries(this._limites)) {
      if (!Number.isInteger(value) || value < 0) {
        throw new TypeError(
          `${campo} deve ser um inteiro maior ou igual a zero.`,
        );
      }
    }
    for (const caso of SCHEDULER_CORPUS.cases) {
      let cron: string;
      let timezone: string;
      let depoisDe: IsoNormalizado;
      let fim: IsoNormalizado | null;
      let proxima: string | null;
      try {
        cron = normalizarCron(caso.cron);
        timezone = normalizarTimezone(caso.timezone);
        if (
          caso.timezone_canonical !== undefined &&
          timezone !== caso.timezone_canonical
        ) {
          throw new TypeError("Corpus possui timezone canonico inconsistente.");
        }
        depoisDe = normalizarIso(caso.depois_de, "depois_de");
        fim = caso.fim == null ? null : normalizarIso(caso.fim, "fim");
        proxima = caso.proxima_execucao == null
          ? null
          : normalizarIso(caso.proxima_execucao, "proxima_execucao").texto;
      } catch (error) {
        if (!caso.erro) throw error;
        continue;
      }
      const key = chaveCron(
        cron,
        timezone,
        depoisDe.micros,
        fim?.micros ?? null,
      );
      const existing = this._cronCorpus.get(key);
      if (existing) {
        if (
          existing.proxima_execucao !== proxima ||
          existing.erro !== caso.erro
        ) {
          throw new TypeError(
            "Corpus cron contem casos canonicos conflitantes.",
          );
        }
        continue;
      }
      this._cronCorpus.set(key, {
        proxima_execucao: proxima,
        ...(caso.erro ? { erro: caso.erro } : {}),
      });
    }
  }

  /** Agenda um método concreto com estratégia direta ou de pipeline. */
  agenda_tarefa(p: AgendarTarefaParams): Promise<RespostaAgendamento> {
    try {
      const entrada = p as unknown;
      validarCampos(entrada, [
        "method_name",
        "parametros",
        "estrategia",
        "contexto_execucao",
        "execution_date",
        "cron",
        "timezone",
        "fim",
        "metadados",
      ]);
      const methodName = this._textoObrigatorio(
        entrada.method_name,
        "method_name",
      );
      if (methodName.length > MAX_METHOD_NAME_CHARS) {
        throw new SchedulerValidationError(
          "method_name excede o limite permitido.",
        );
      }
      if (
        entrada.estrategia !== "metodo_direto" &&
        entrada.estrategia !== "metodo_pipeline"
      ) {
        throw new SchedulerValidationError(
          "estrategia deve ser metodo_direto ou metodo_pipeline.",
        );
      }
      const parametros = normalizarJson<JsonObject>(
        entrada.parametros,
        "parametros",
        MAX_PARAMETERS_JSON_BYTES,
        true,
      ).valor;
      const metadados = possuiCampo(entrada, "metadados")
        ? normalizarJson<JsonObject>(
          entrada.metadados,
          "metadados",
          MAX_METADATA_JSON_BYTES,
          true,
        ).valor
        : undefined;
      if (!metadados) {
        throw new SchedulerValidationError(
          "Todas as estrategias exigem metadados de entrega.",
        );
      }
      validarMetadadosEntrega(metadados as MetadadosEntrega);
      this._validarRotaComprovada(metadados as MetadadosEntrega);

      let contexto: string | undefined;
      if (entrada.estrategia === "metodo_pipeline") {
        contexto = this._textoObrigatorio(
          entrada.contexto_execucao,
          "contexto_execucao",
        );
        this._validarOrcamentoTexto(contexto, "contexto_execucao");
      } else if (possuiCampo(entrada, "contexto_execucao")) {
        throw new SchedulerValidationError(
          "metodo_direto nao aceita contexto_execucao.",
        );
      }

      const agenda = this._normalizarAgenda(entrada);
      this._validarLimitesOperacionais();
      const scheduleId = this._novoUuid();
      const definicao = {
        schedule_id: scheduleId,
        metodo: methodName,
        parametros,
        estrategia: entrada.estrategia,
        ...(contexto ? { contexto_execucao: contexto } : {}),
        ...(metadados ? { metadados } : {}),
        ...this._camposPublicosAgenda(agenda),
      } as DefinicaoTarefa;
      this._registrarCriacao(definicao);
      return Promise.resolve({
        success: true,
        data: {
          schedule_id: scheduleId,
          proxima_execucao: definicao.proxima_execucao,
        },
      });
    } catch (error) {
      return Promise.resolve(falha(mensagemErro(error)));
    }
  }

  /** Agenda uma receita para seleção de AI Functions pela pipeline. */
  agenda_receita(p: AgendarReceitaParams): Promise<RespostaAgendamento> {
    try {
      const entrada = p as unknown;
      validarCampos(entrada, [
        "receita",
        "execution_date",
        "cron",
        "timezone",
        "fim",
        "metadados",
      ]);
      const receita = this._textoObrigatorio(entrada.receita, "receita");
      this._validarOrcamentoTexto(receita, "receita");
      const metadados = normalizarJson<MetadadosReceita>(
        entrada.metadados,
        "metadados",
        MAX_METADATA_JSON_BYTES,
        true,
      ).valor;
      validarMetadadosEntrega(metadados);
      this._validarRotaComprovada(metadados);
      const agenda = this._normalizarAgenda(entrada);
      this._validarLimitesOperacionais();
      const scheduleId = this._novoUuid();
      const definicao = {
        schedule_id: scheduleId,
        estrategia: "receita_pipeline",
        receita,
        metadados,
        ...this._camposPublicosAgenda(agenda),
      } as DefinicaoTarefa;
      this._registrarCriacao(definicao);
      return Promise.resolve({
        success: true,
        data: {
          schedule_id: scheduleId,
          proxima_execucao: definicao.proxima_execucao,
        },
      });
    } catch (error) {
      return Promise.resolve(falha(mensagemErro(error)));
    }
  }

  /** Lista definições conforme a paginação informada. */
  listar_tarefas(
    p: ListarTarefasParams,
  ): Promise<RespostaListagemTarefas> {
    try {
      const entrada = p as unknown;
      validarCampos(entrada, ["pagina", "limite"]);
      validarPaginacao(entrada);
      return Promise.resolve(
        paginar([...this._tarefas].reverse().map(clonar), p),
      );
    } catch (error) {
      return Promise.resolve(falha(mensagemErro(error)));
    }
  }

  /** Lista as ocorrências de uma definição. */
  listar_execucoes(
    p: ListarExecucoesParams,
  ): Promise<RespostaListagemExecucoes> {
    try {
      const entrada = p as unknown;
      validarCampos(entrada, ["schedule_id", "pagina", "limite"]);
      const scheduleId = this._textoObrigatorio(
        entrada.schedule_id,
        "schedule_id",
      );
      validarPaginacao(entrada);
      const execucoes = this._execucoes
        .filter((execucao) => execucao.schedule_id === scheduleId)
        .sort((a, b) => {
          const time = Number(
            normalizarIso(b.scheduled_for, "scheduled_for").micros -
              normalizarIso(a.scheduled_for, "scheduled_for").micros,
          );
          return time || b.execution_id.localeCompare(a.execution_id);
        })
        .map(clonar);
      return Promise.resolve(paginar(execucoes, p));
    } catch (error) {
      return Promise.resolve(falha(mensagemErro(error)));
    }
  }

  /** Cancela uma definição pelo identificador opaco. */
  cancelar_tarefa_por_id(
    p: { schedule_id: string },
  ): Promise<RespostaCancelamentoTarefa> {
    try {
      const entrada = p as unknown;
      validarCampos(entrada, ["schedule_id"]);
      const scheduleId = this._textoObrigatorio(
        entrada.schedule_id,
        "schedule_id",
      );
      return Promise.resolve(this._cancelarPorId(scheduleId));
    } catch (error) {
      return Promise.resolve(falha(mensagemErro(error)));
    }
  }

  /** Cancela a próxima definição associada a um método. */
  cancelar_tarefa(
    p: { method_name: string },
  ): Promise<RespostaCancelamentoTarefa> {
    try {
      const entrada = p as unknown;
      validarCampos(entrada, ["method_name"]);
      const methodName = this._textoObrigatorio(
        entrada.method_name,
        "method_name",
      );
      const tarefa = this._tarefas
        .filter((item) => "metodo" in item && item.metodo === methodName)
        .sort((a, b) => {
          const time = Number(
            normalizarIso(a.proxima_execucao, "proxima_execucao").micros -
              normalizarIso(b.proxima_execucao, "proxima_execucao").micros,
          );
          return time || a.schedule_id.localeCompare(b.schedule_id);
        })[0];
      if (!tarefa) {
        const canceledId = this._canceladasPorMetodo.get(methodName);
        return Promise.resolve(
          canceledId
            ? { success: true, data: { schedule_id: canceledId } }
            : falha("Agendamento nao encontrado."),
        );
      }
      return Promise.resolve(this._cancelarPorId(tarefa.schedule_id));
    } catch (error) {
      return Promise.resolve(falha(mensagemErro(error)));
    }
  }

  /** Edita somente campos de uma futura ocorrência ainda não materializada. */
  editar_tarefa(p: EditarTarefaParams): Promise<RespostaEdicaoTarefa> {
    try {
      const entrada = p as unknown;
      validarCampos(entrada, [
        "schedule_id",
        "parametros",
        "contexto_execucao",
        "receita",
        "metadados",
        "execution_date",
        "cron",
        "timezone",
        "fim",
      ]);
      const scheduleId = this._textoObrigatorio(
        entrada.schedule_id,
        "schedule_id",
      );
      const index = this._tarefas.findIndex((item) =>
        item.schedule_id === scheduleId
      );
      if (index === -1) {
        throw new SchedulerValidationError("Agendamento nao encontrado.");
      }
      const now = isoDaData(this._agora());
      const atual = this._tarefas[index];
      if (
        normalizarIso(atual.proxima_execucao, "proxima_execucao").micros <=
          now.micros
      ) {
        throw new SchedulerValidationError(
          "Somente uma ocorrencia futura nao materializada pode ser editada.",
        );
      }
      if (this._possuiExecucaoAtiva(scheduleId)) {
        throw new SchedulerValidationError(
          "A proxima ocorrencia ja foi materializada e nao pode ser editada.",
        );
      }

      const atualizada = clonar(atual) as DefinicaoTarefa;
      if (possuiCampo(entrada, "parametros")) {
        if (atualizada.estrategia === "receita_pipeline") {
          throw new SchedulerValidationError(
            "receita_pipeline nao aceita parametros.",
          );
        }
        atualizada.parametros = normalizarJson<JsonObject>(
          entrada.parametros,
          "parametros",
          MAX_PARAMETERS_JSON_BYTES,
          true,
        ).valor;
      }
      if (possuiCampo(entrada, "contexto_execucao")) {
        if (atualizada.estrategia !== "metodo_pipeline") {
          throw new SchedulerValidationError(
            "Somente metodo_pipeline aceita contexto_execucao.",
          );
        }
        atualizada.contexto_execucao = this._textoObrigatorio(
          entrada.contexto_execucao,
          "contexto_execucao",
        );
      }
      if (possuiCampo(entrada, "receita")) {
        if (atualizada.estrategia !== "receita_pipeline") {
          throw new SchedulerValidationError(
            "Somente receita_pipeline aceita receita.",
          );
        }
        atualizada.receita = this._textoObrigatorio(
          entrada.receita,
          "receita",
        );
      }
      if (possuiCampo(entrada, "metadados")) {
        const metadadosAtualizados = normalizarJson<JsonObject>(
          entrada.metadados,
          "metadados",
          MAX_METADATA_JSON_BYTES,
          true,
        ).valor as MetadadosEntrega;
        validarMetadadosEntrega(metadadosAtualizados);
        atualizada.metadados = metadadosAtualizados;
      }

      const editandoData = possuiCampo(entrada, "execution_date");
      const editandoCron = ["cron", "timezone", "fim"].some((campo) =>
        possuiCampo(entrada, campo)
      );
      if (editandoData && editandoCron) {
        throw new SchedulerValidationError(
          "Edite somente execution_date ou os campos de cron.",
        );
      }
      if ("cron" in atualizada && editandoData) {
        throw new SchedulerValidationError(
          "Uma definicao cron nao aceita execution_date.",
        );
      }
      if ("execution_date" in atualizada && editandoCron) {
        throw new SchedulerValidationError(
          "Uma definicao one-shot nao aceita campos de cron.",
        );
      }
      if (editandoData) {
        const executionDate = normalizarIso(
          entrada.execution_date,
          "execution_date",
        );
        if (executionDate.micros <= now.micros) {
          throw new SchedulerValidationError(
            "execution_date deve estar no futuro.",
          );
        }
        atualizada.execution_date = executionDate.texto;
        atualizada.proxima_execucao = executionDate.texto;
      } else if (editandoCron && "cron" in atualizada) {
        const cron = normalizarCron(entrada.cron ?? atualizada.cron);
        const timezone = normalizarTimezone(
          entrada.timezone ?? atualizada.timezone,
        );
        const fim = possuiCampo(entrada, "fim")
          ? normalizarIso(entrada.fim, "fim").texto
          : atualizada.fim;
        const proxima = this._proximaExecucaoCron(
          cron,
          timezone,
          now,
          fim ? normalizarIso(fim, "fim") : null,
        );
        if (!proxima) {
          throw new SchedulerValidationError(
            "fim nao permite nenhuma execucao futura.",
          );
        }
        atualizada.cron = cron;
        atualizada.timezone = timezone;
        if (fim) atualizada.fim = fim;
        atualizada.proxima_execucao = proxima;
      }

      if (atualizada.estrategia === "metodo_pipeline") {
        this._validarOrcamentoTexto(
          atualizada.contexto_execucao,
          "contexto_execucao",
        );
      } else if (atualizada.estrategia === "receita_pipeline") {
        this._validarOrcamentoTexto(atualizada.receita, "receita");
      }
      this._validarRotaComprovada(atualizada.metadados);
      this._tarefas[index] = atualizada;
      return Promise.resolve({
        success: true,
        data: {
          schedule_id: scheduleId,
          proxima_execucao: atualizada.proxima_execucao,
        },
      });
    } catch (error) {
      return Promise.resolve(falha(mensagemErro(error)));
    }
  }

  /** Retorna o contexto da ocorrência atual ou `null` fora do Scheduler. */
  contexto_execucao(
    p: Record<string, never> = {},
  ): Promise<RespostaContextoExecucao> {
    try {
      validarCampos(p, []);
      return Promise.resolve(
        this._contexto_execucao ? clonar(this._contexto_execucao) : null,
      );
    } catch (error) {
      return Promise.resolve(falha(mensagemErro(error)));
    }
  }

  /** @internal Materializa e executa ocorrências exclusivamente na suíte. */
  async [PROCESSAR_MOCK_TEST](): Promise<SchedulerMockProcessamento> {
    if (this._processando) return { materializadas: 0, executadas: 0 };
    this._processando = true;
    try {
      const materializadas = this._materializarVencidas();
      const executadas = await this._executarMaterializadas();
      return { materializadas, executadas };
    } finally {
      this._processando = false;
    }
  }

  /** @internal Normaliza um texto obrigatório. */
  private _textoObrigatorio(value: unknown, campo: string): string {
    if (typeof value !== "string" || !value.trim()) {
      throw new SchedulerValidationError(`${campo} e obrigatorio.`);
    }
    const normalized = value.trim();
    validarUnicode(normalized);
    return normalized;
  }

  /** @internal Gera um identificador opaco e não repetido no mock. */
  private _novoUuid(): string {
    const id = this._gerarUuid().trim();
    if (!UUID_RE.test(id)) {
      throw new SchedulerValidationError(
        "gerar_uuid do mock deve retornar um UUID opaco valido.",
      );
    }
    if (this._uuids.has(id)) {
      throw new SchedulerValidationError(
        "gerar_uuid do mock retornou um UUID duplicado.",
      );
    }
    this._uuids.add(id);
    return id;
  }

  /** @internal Exige evidência explícita da rota no mock. */
  private _validarRotaComprovada(metadados: MetadadosEntrega): void {
    if (!this._validarRota) {
      throw new SchedulerValidationError(
        "Mock Scheduler requer validar_rota para comprovar tenant, interface e destino.",
      );
    }
    let accepted = false;
    try {
      accepted = this._validarRota(clonar(metadados));
    } catch {
      throw new SchedulerValidationError(
        "Mock Scheduler nao conseguiu comprovar a rota de entrega.",
      );
    }
    if (!accepted) {
      throw new SchedulerValidationError(
        "Mock Scheduler nao conseguiu comprovar a rota de entrega.",
      );
    }
  }

  /** @internal Normaliza a configuração temporal de uma definição. */
  private _normalizarAgenda(
    entrada: Record<string, unknown>,
  ): AgendaNormalizada {
    const hasDate = possuiCampo(entrada, "execution_date");
    const hasCron = possuiCampo(entrada, "cron");
    if (hasDate === hasCron) {
      throw new SchedulerValidationError(
        "Informe somente execution_date (one-shot) ou cron.",
      );
    }
    const now = isoDaData(this._agora());
    if (hasDate) {
      if (possuiCampo(entrada, "timezone") || possuiCampo(entrada, "fim")) {
        throw new SchedulerValidationError(
          "Agendamento one-shot nao aceita timezone ou fim.",
        );
      }
      const executionDate = normalizarIso(
        entrada.execution_date,
        "execution_date",
      );
      if (executionDate.micros <= now.micros) {
        throw new SchedulerValidationError(
          "execution_date deve estar no futuro.",
        );
      }
      return {
        execution_date: executionDate.texto,
        proxima_execucao: executionDate.texto,
      };
    }

    if (!possuiCampo(entrada, "timezone")) {
      throw new SchedulerValidationError("cron e timezone sao obrigatorios.");
    }
    const cron = normalizarCron(entrada.cron);
    const timezone = normalizarTimezone(entrada.timezone);
    const fim = possuiCampo(entrada, "fim")
      ? normalizarIso(entrada.fim, "fim")
      : null;
    const proxima = this._proximaExecucaoCron(
      cron,
      timezone,
      now,
      fim,
    );
    if (!proxima) {
      throw new SchedulerValidationError(
        "fim nao permite nenhuma execucao futura.",
      );
    }
    return {
      cron,
      timezone,
      ...(fim ? { fim: fim.texto } : {}),
      proxima_execucao: proxima,
    };
  }

  /** @internal Projeta apenas os campos temporais públicos. */
  private _camposPublicosAgenda(
    agenda: AgendaNormalizada,
  ):
    & (DefinicaoOneShot | DefinicaoCron)
    & Pick<DefinicaoComum, "proxima_execucao"> {
    if ("execution_date" in agenda) {
      return {
        execution_date: agenda.execution_date,
        proxima_execucao: agenda.proxima_execucao,
      };
    }
    return {
      cron: agenda.cron,
      timezone: agenda.timezone,
      ...(agenda.fim ? { fim: agenda.fim } : {}),
      proxima_execucao: agenda.proxima_execucao,
    };
  }

  /** @internal Consulta o próximo instante no corpus autoritativo. */
  private _proximaExecucaoCron(
    cron: string,
    timezone: string,
    depoisDe: IsoNormalizado,
    fim: IsoNormalizado | null,
  ): string | null {
    const key = chaveCron(cron, timezone, depoisDe.micros, fim?.micros ?? null);
    const result = this._cronCorpus.get(key);
    if (!result) {
      throw new SchedulerValidationError(
        "Mock Scheduler sem paridade cron comprovada para este caso; execute um teste integrado da plataforma.",
      );
    }
    if (result.erro) throw new SchedulerValidationError(result.erro);
    return result.proxima_execucao;
  }

  /** @internal Valida o limite de tokens para contexto ou receita. */
  private _validarOrcamentoTexto(
    texto: string,
    campo: "contexto_execucao" | "receita",
  ): void {
    if (!this._modelo) {
      throw new SchedulerValidationError(
        `Mock Scheduler requer configuracao deterministica de modelo para validar ${campo}.`,
        `${campo}_model_unavailable`,
      );
    }
    let capacidade: number;
    let tokens: number;
    try {
      capacidade = this._modelo.capacidade_entrada_disponivel_tokens();
      tokens = this._modelo.contar_tokens(texto);
    } catch {
      throw new SchedulerValidationError(
        "Configuracao de modelo do mock falhou ao calcular o orcamento de tokens.",
      );
    }
    if (
      !Number.isInteger(capacidade) || capacidade <= 0 ||
      !Number.isInteger(tokens) || tokens < 0
    ) {
      throw new SchedulerValidationError(
        "Configuracao de modelo do mock deve retornar contagens inteiras validas.",
      );
    }
    const limite = Math.floor(capacidade * TEXT_BUDGET_RATIO);
    if (tokens > limite) {
      throw new SchedulerValidationError(
        `${campo} excede 20% da capacidade de entrada disponivel do modelo.`,
        `${campo}_too_large`,
      );
    }
  }

  /** @internal Aplica os limites operacionais configurados no mock. */
  private _validarLimitesOperacionais(): void {
    const now = this._agora().getTime();
    if (!Number.isFinite(now)) {
      throw new SchedulerValidationError(
        "Relogio do mock retornou data invalida.",
      );
    }
    const activeIds = new Set(this._tarefas.map((item) => item.schedule_id));
    for (const execution of this._execucoes) {
      if (ACTIVE_EXECUTION_STATUSES.has(execution.status)) {
        activeIds.add(execution.schedule_id);
      }
    }
    if (
      this._limites.definicoes_ativas > 0 &&
      activeIds.size >= this._limites.definicoes_ativas
    ) {
      throw new SchedulerValidationError(
        "Limite de agendamentos ativos atingido.",
      );
    }
    while (this._criacoes.length && this._criacoes[0] <= now - 60_000) {
      this._criacoes.shift();
    }
    if (
      this._limites.criacoes_por_minuto > 0 &&
      this._criacoes.length >= this._limites.criacoes_por_minuto
    ) {
      throw new SchedulerValidationError(
        "Muitas tarefas foram agendadas em pouco tempo. Aguarde um minuto e tente novamente.",
      );
    }
  }

  /** @internal Registra uma nova definição no mock. */
  private _registrarCriacao(definicao: DefinicaoTarefa): void {
    this._tarefas.push(clonar(definicao));
    this._criacoes.push(this._agora().getTime());
  }

  /** @internal Indica se uma definição possui ocorrência ativa. */
  private _possuiExecucaoAtiva(scheduleId: string): boolean {
    return this._execucoes.some((execution) =>
      execution.schedule_id === scheduleId &&
      ACTIVE_EXECUTION_STATUSES.has(execution.status)
    );
  }

  /** @internal Implementa o cancelamento idempotente por identificador. */
  private _cancelarPorId(scheduleId: string): RespostaCancelamentoTarefa {
    const index = this._tarefas.findIndex((item) =>
      item.schedule_id === scheduleId
    );
    const activeExecutions = this._execucoes.filter((execution) =>
      execution.schedule_id === scheduleId &&
      ACTIVE_EXECUTION_STATUSES.has(execution.status)
    );
    if (
      activeExecutions.some((execution) => execution.status === "executing")
    ) {
      return falha(
        "Agendamento nao pode ser cancelado porque a execucao ja iniciou.",
      );
    }
    if (index === -1 && activeExecutions.length === 0) {
      return this._canceladas.has(scheduleId)
        ? { success: true, data: { schedule_id: scheduleId } }
        : falha("Agendamento nao encontrado.");
    }

    const definition = index >= 0
      ? this._tarefas[index]
      : this._snapshots.get(activeExecutions[0].execution_id);
    if (index >= 0) this._tarefas.splice(index, 1);
    const finishedAt = isoDaData(this._agora()).texto;
    this._execucoes = this._execucoes.map((execution) => {
      if (
        execution.schedule_id !== scheduleId ||
        !CANCELLABLE_EXECUTION_STATUSES.has(execution.status)
      ) {
        return execution;
      }
      return {
        schedule_id: execution.schedule_id,
        execution_id: execution.execution_id,
        scheduled_for: execution.scheduled_for,
        attempt: execution.attempt,
        idempotency_key: execution.idempotency_key,
        estrategia: execution.estrategia,
        status: "cancelled",
        resultado: null,
        finished_at: finishedAt,
      };
    });
    this._canceladas.add(scheduleId);
    if (definition && typeof definition.metodo === "string") {
      this._canceladasPorMetodo.set(definition.metodo, scheduleId);
    }
    return { success: true, data: { schedule_id: scheduleId } };
  }

  /** @internal Materializa no máximo uma ocorrência vencida por definição. */
  private _materializarVencidas(): number {
    const now = isoDaData(this._agora());
    const due = [...this._tarefas].sort((a, b) => {
      const time = Number(
        normalizarIso(a.proxima_execucao, "proxima_execucao").micros -
          normalizarIso(b.proxima_execucao, "proxima_execucao").micros,
      );
      return time || a.schedule_id.localeCompare(b.schedule_id);
    });
    let count = 0;
    for (const listed of due) {
      const index = this._tarefas.findIndex((item) =>
        item.schedule_id === listed.schedule_id
      );
      if (index === -1 || this._possuiExecucaoAtiva(listed.schedule_id)) {
        continue;
      }
      const definition = this._tarefas[index];
      const scheduled = normalizarIso(
        definition.proxima_execucao,
        "proxima_execucao",
      );
      if (scheduled.micros > now.micros) continue;

      let next: string | null = null;
      if (typeof definition.cron === "string") {
        const base = scheduled.micros > now.micros ? scheduled : now;
        next = this._proximaExecucaoCron(
          definition.cron,
          definition.timezone,
          base,
          definition.fim ? normalizarIso(definition.fim, "fim") : null,
        );
      }
      const executionId = this._novoUuid();
      const context: ContextoExecucao = {
        schedule_id: definition.schedule_id,
        execution_id: executionId,
        scheduled_for: definition.proxima_execucao,
        attempt: 0,
        idempotency_key: this._novoUuid(),
      };
      const execution: ExecucaoPendente = {
        ...context,
        estrategia: definition.estrategia,
        status: "pending_dispatch",
        resultado: null,
      };
      this._execucoes.push(execution);
      this._snapshots.set(executionId, clonar(definition));
      if (typeof definition.cron === "string" && next) {
        this._tarefas[index] = {
          ...definition,
          proxima_execucao: next,
        };
      } else {
        this._tarefas.splice(index, 1);
      }
      count++;
    }
    return count;
  }

  /** @internal Executa as ocorrências materializadas pela suíte. */
  private async _executarMaterializadas(): Promise<number> {
    if (!this._executar) return 0;
    const pendentes = this._execucoes.filter((execution) =>
      execution.status === "pending_dispatch"
    );
    let count = 0;
    for (const pending of pendentes) {
      const index = this._execucoes.findIndex((execution) =>
        execution.execution_id === pending.execution_id
      );
      const snapshot = this._snapshots.get(pending.execution_id);
      if (index === -1 || !snapshot) continue;
      const attempt = pending.attempt + 1;
      const startedAt = isoDaData(this._agora()).texto;

      try {
        if (snapshot.estrategia === "metodo_pipeline") {
          this._validarOrcamentoTexto(
            snapshot.contexto_execucao,
            "contexto_execucao",
          );
        } else if (snapshot.estrategia === "receita_pipeline") {
          this._validarOrcamentoTexto(snapshot.receita, "receita");
        }
      } catch (error) {
        const validation = error instanceof SchedulerValidationError
          ? error
          : new SchedulerValidationError("Falha ao validar entrada do modelo.");
        this._execucoes[index] = {
          ...pending,
          attempt,
          status: "failed",
          resultado: null,
          erro_codigo: "pipeline_text_invalid",
          erro_resumo: sanitizarErro(validation.message),
          finished_at: isoDaData(this._agora()).texto,
        };
        count++;
        continue;
      }

      const context: ContextoExecucao = {
        schedule_id: pending.schedule_id,
        execution_id: pending.execution_id,
        scheduled_for: pending.scheduled_for,
        attempt,
        idempotency_key: pending.idempotency_key,
      };
      this._execucoes[index] = {
        ...context,
        estrategia: pending.estrategia,
        status: "executing",
        resultado: null,
        started_at: startedAt,
      };
      const previousContext = this._contexto_execucao;
      this._contexto_execucao = context;
      try {
        const result = await this._executar({
          definicao: clonar(snapshot),
          contexto: clonar(context),
        });
        this._aplicarResultado(index, result, startedAt);
        const completed = this._execucoes[index] as ExecucaoTarefa;
        if (
          completed.status === "failed" &&
          completed.erro_codigo === "scheduled_target_removed"
        ) {
          this._tarefas = this._tarefas.filter((definition) =>
            definition.schedule_id !== pending.schedule_id
          );
        }
      } catch (error) {
        this._execucoes[index] = {
          ...context,
          estrategia: pending.estrategia,
          status: "failed",
          resultado: null,
          erro_codigo: "method_failed",
          erro_resumo: sanitizarErro(
            error instanceof Error ? error.message : error,
          ),
          started_at: startedAt,
          finished_at: isoDaData(this._agora()).texto,
        };
      } finally {
        this._contexto_execucao = previousContext;
      }
      count++;
    }
    return count;
  }

  /** @internal Valida e grava o resultado de uma ocorrência simulada. */
  private _aplicarResultado(
    index: number,
    result: SchedulerMockResultado,
    startedAt: string,
  ): void {
    const current = this._execucoes[index];
    const base = {
      schedule_id: current.schedule_id,
      execution_id: current.execution_id,
      scheduled_for: current.scheduled_for,
      attempt: current.attempt,
      idempotency_key: current.idempotency_key,
      estrategia: current.estrategia,
    };
    const finishedAt = isoDaData(this._agora()).texto;
    let resultado: JsonValue;
    try {
      const resultadoRecebido = result.status === "succeeded" ||
          Object.hasOwn(result, "resultado")
        ? result.resultado
        : null;
      resultado = normalizarJson<JsonValue>(
        resultadoRecebido,
        "resultado",
        MAX_RESULT_JSON_BYTES,
        false,
      ).valor;
    } catch (error) {
      const validation = error instanceof SchedulerValidationError
        ? error
        : new SchedulerValidationError("Resultado JSON invalido.");
      this._execucoes[index] = {
        ...base,
        status: "failed",
        resultado: null,
        erro_codigo: validation.code === "json_too_large"
          ? "result_too_large"
          : "result_invalid_json",
        erro_resumo: sanitizarErro(validation.message),
        started_at: startedAt,
        finished_at: finishedAt,
      };
      return;
    }
    if (result.status === "succeeded") {
      this._execucoes[index] = {
        ...base,
        status: "succeeded",
        resultado,
        started_at: startedAt,
        finished_at: finishedAt,
      };
      return;
    }
    this._execucoes[index] = {
      ...base,
      status: result.status,
      resultado,
      erro_codigo: normalizarCodigoErro(
        result.erro_codigo,
        result.status === "uncertain" ? "result_uncertain" : "method_failed",
      ),
      erro_resumo: sanitizarErro(result.erro_resumo),
      started_at: startedAt,
      finished_at: finishedAt,
    };
  }
}

/** @internal Seam exclusivo da suite; nao integra os exports publicos do pacote. */
export const __schedulerTestSeam = Object.freeze({
  processar(scheduler: SchedulerMetodos): Promise<SchedulerMockProcessamento> {
    return scheduler[PROCESSAR_MOCK_TEST]();
  },
});
