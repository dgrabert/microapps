import { GestorArquivos } from "./arquivos.ts";
import { Arquivos } from "./arquivos_facade.ts";
import { ControladorFluxo } from "./fluxo.ts";
import { InfosConta, InfosRobo, InfosUser } from "./infosUser.ts";
import {
  ChatWootInterface,
  ControladorInterface,
  LivechatInterface,
  TelegramInterface,
  WhatsappInterface,
  WhatsappNoInterface,
} from "./interfaces.ts";
import { GPT } from "./llm.ts";
import { Logger } from "./logger.ts";
import { Conversa } from "./mensagens.ts";
import { PromptNode } from "./prompt.ts";
import { SchedulerMetodos } from "./scheduler.ts";
import { VarsUser } from "./varsUser.ts";
import { FollowUp } from "./follow_up.ts";
import { CRM } from "./crm.ts";
import { PortalAPI } from "./portalApi.ts";
import { MicroAppUtils } from "./utils.ts";
import { SDK_VERSION_TUPLE } from "./version.ts";

const BRIDGE_CONTEXT_IDS_KEY = Symbol.for(
  "@virti/microapp-sdk.bridge-context-ids",
);
const LEGACY_CONTEXT_ID_MAX = 1_000_000;
const bridgeGlobal = globalThis as
  & typeof globalThis
  & Record<PropertyKey, unknown>;
if (!(bridgeGlobal[BRIDGE_CONTEXT_IDS_KEY] instanceof Set)) {
  bridgeGlobal[BRIDGE_CONTEXT_IDS_KEY] = new Set();
}

const activeBridgeContextIds = bridgeGlobal[BRIDGE_CONTEXT_IDS_KEY] as Set<
  number
>;

type BridgeCall = {
  context_id: number;
  reject: (reason?: unknown) => void;
  resolve: (value: unknown) => void;
};

/**
 * Documentacao publica opcional de um Microapp TypeScript.
 *
 * Quando declarada em `MicroApp.__documentation__`, a descricao geral e as
 * descricoes dos parametros podem ser exibidas no Portal e entregues a uma LLM.
 * Declare-a como objeto literal com `satisfies MicroAppDocumentation`. Use
 * somente texto publico e nunca inclua valores de credenciais.
 *
 * Limites: 4000 caracteres na descricao geral e 2000 por parametro.
 */
export type MicroAppDocumentation = Readonly<{
  description: string;
  constructorParams: Readonly<Record<string, string>>;
}>;

/** Erro sanitizado retornado por uma chamada da bridge. */
export class BridgeError extends Error {
  /** Categoria estável e sanitizada da falha. */
  readonly category: string;

  /** Cria um erro de bridge sem metadados internos do runtime. */
  constructor(message: string, category = "callback_error") {
    super(message);
    this.name = "BridgeError";
    this.category = category;
  }
}

/** Reconhece BridgeError mesmo quando o transporte nao preserva o prototype. */
export function isBridgeError(value: unknown): value is BridgeError {
  if (value === null || typeof value !== "object") return false;
  const error = value as {
    name?: unknown;
    message?: unknown;
    category?: unknown;
  };
  return error.name === "BridgeError" &&
    typeof error.message === "string" &&
    typeof error.category === "string" && error.category.length > 0;
}

function randomSafeInteger(): number {
  const values = crypto.getRandomValues(new Uint32Array(2));
  return (values[0] & 0x1f_ffff) * 0x1_0000_0000 + values[1];
}

/** Classe base que disponibiliza os serviços públicos de um Microapp. */
export class MicroApp {
  /** Cliente de modelos de linguagem. */
  llm: GPT;
  /** Estado textual persistente do usuário. */
  vars: VarsUser;
  /** Estado estruturado persistente do usuário. */
  infosUser: InfosUser;
  /** Estado estruturado persistente do robô. */
  infosRobo: InfosRobo;
  /** Estado estruturado persistente da conta. */
  infosConta: InfosConta;
  /** Logger contextual do Microapp. */
  logger: Logger;
  /** Controlador das etapas do fluxo atual. */
  fluxo: ControladorFluxo;
  /** Árvore de prompt da execução atual. */
  prompt: PromptNode;
  /** Operações de baixo nível para arquivos. */
  gestor_arquivos: GestorArquivos;
  /** Fachada de anexos e arquivos da conversa. */
  arquivos: Arquivos;
  /** Conversa e mensagens do contexto atual. */
  conversa: Conversa;
  /** Interface de livechat do contexto atual. */
  interface_livechat: LivechatInterface;
  /** Interface oficial de WhatsApp do contexto atual. */
  interface_whatsapp: WhatsappInterface;
  /** Interface direta `whatsapp_no` do contexto atual. */
  interface_whatsapp_no: WhatsappNoInterface;
  /** Interface Chatwoot do contexto atual. */
  interface_chatwoot: ChatWootInterface;
  /** Interface Telegram do contexto atual. */
  interface_telegram: TelegramInterface;
  /** Identificação e operações da interface ativa. */
  controlador_interface: ControladorInterface;
  /** Operações públicas do Scheduler. */
  metodosagendados: SchedulerMetodos;
  /** Operações de follow-up da conversa. */
  fup: FollowUp;
  /** Integrações de CRM configuradas. */
  crm: CRM;
  /** Capacidades administrativas públicas da PortalAPI. */
  portalApi: PortalAPI;
  /** Utilitários públicos da SDK. */
  utils: MicroAppUtils;

  /** Versão da SDK no formato legado de tupla. */
  static __version__: [number, number, number] = SDK_VERSION_TUPLE;

  /** Metadata publica opcional, extraida estaticamente do Microapp concreto. */
  declare static readonly __documentation__?: MicroAppDocumentation;

  /** @internal Registro preenchido pelos decorators para o runtime. */
  static __pipeline__: Record<string, Record<string, unknown>> = {
    preprocessing: {},
    ai_function: {},
    moderator: {},
    postprocessing: {},
    exposed: {},
    api: {},
  };

  /** @internal Chamadas de bridge pendentes injetadas pelo runtime. */
  static __calls__: BridgeCall[] = [];

  /** @internal Reserva um identificador seguro para uma chamada da bridge. */
  static __next_call_id__(
    calls: ReadonlyArray<Pick<BridgeCall, "context_id">> = MicroApp.__calls__,
    generate: () => number = randomSafeInteger,
  ): number {
    let contextId: number;
    do {
      contextId = generate();
    } while (
      !Number.isSafeInteger(contextId) || contextId <= LEGACY_CONTEXT_ID_MAX ||
      activeBridgeContextIds.has(contextId) ||
      calls.some((call) => call.context_id === contextId)
    );

    activeBridgeContextIds.add(contextId);
    return contextId;
  }

  /** @internal Libera um identificador concluído da bridge. */
  static __release_call_id__(contextId: number): void {
    activeBridgeContextIds.delete(contextId);
  }

  /** @internal Canal de comunicação injetado pelo runtime. */
  static __bridge__ = {
    call: function (_params: object) {},
    receive: function (
      params: {
        error_message?: string;
        category?: string;
        /** Compatibilidade de leitura com runtimes anteriores. */
        error_category?: string;
        microapp_name?: string;
        function_name?: string;
        type: string;
        context_id: number;
        value: unknown;
        message?: string;
      },
    ): unknown {
      if (params.type !== "execution_result") return;

      const index = MicroApp.__calls__.findIndex((call) =>
        call.context_id === params.context_id
      );
      if (index === -1) return;
      const [call] = MicroApp.__calls__.splice(index, 1);
      MicroApp.__release_call_id__(params.context_id);
      if (params.error_message) {
        call.reject(
          new BridgeError(
            params.error_message ?? params.message ??
              "Erro ao executar callback",
            params.category ?? params.error_category ?? "callback_error",
          ),
        );
        return;
      }

      // TODO: tratar tambem casos como array de objetos
      const value = params.value as {
        __meta__?: { name?: unknown };
      } | null;
      const className = value?.__meta__?.name;
      if (typeof className !== "string" || !className) {
        call.resolve(params.value);
        return;
      }

      try {
        const obj = eval(`new ${className}()`);
        Object.assign(obj, value);
        call.resolve(obj);
      } catch (_err) {
        call.resolve(params.value);
      }
    },
  };

  /** Inicializa os wrappers públicos disponíveis ao Microapp. */
  constructor() {
    this.llm = new GPT();
    this.vars = new VarsUser();
    this.logger = new Logger();
    this.fluxo = new ControladorFluxo();
    this.infosUser = new InfosUser();
    this.infosRobo = new InfosRobo();
    this.infosConta = new InfosConta();
    this.prompt = new PromptNode("Mock Root");
    this.gestor_arquivos = new GestorArquivos();
    this.conversa = new Conversa();
    this.arquivos = new Arquivos(this.gestor_arquivos, this.conversa);
    this.interface_livechat = new LivechatInterface();
    this.interface_whatsapp = new WhatsappInterface();
    this.interface_whatsapp_no = new WhatsappNoInterface();
    this.interface_chatwoot = new ChatWootInterface();
    this.interface_telegram = new TelegramInterface();
    this.controlador_interface = new ControladorInterface();
    this.metodosagendados = new SchedulerMetodos();
    this.fup = new FollowUp();
    this.crm = new CRM();
    this.portalApi = new PortalAPI();
    this.utils = new MicroAppUtils();
  }
}
