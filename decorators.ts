import { MicroApp } from "./base.ts";
import { type ApiDecoratorConfig, ApiRequest } from "./api.ts";
import type { Mensagem } from "./mensagens.ts";

/** Valor síncrono ou assíncrono aceito pelos decorators de pipeline. */
export type MaybePromise<T> = T | Promise<T>;

/** Item que pode ser adicionado à conversa por um método de pipeline. */
export type PipelineOutputItem = string | Mensagem;

/** Conteúdo adicionado à conversa por um método de pipeline. */
export type PipelineOutput =
  | PipelineOutputItem
  | readonly PipelineOutputItem[];

/**
 * Resultado de preprocessing e postprocessing.
 *
 * Um conteúdo simples preserva o comportamento legado de adicionar e
 * interromper. A tupla separa explicitamente o conteúdo do controle do fluxo.
 */
export type PipelineResult =
  | void
  | null
  | PipelineOutput
  | readonly [interrompe: boolean, resposta: PipelineOutput];

/** Resultado aceito de uma AI Function. */
export type AiFunctionResult =
  | string
  | readonly [interrompe: boolean, resposta: PipelineOutput];

/** Parâmetros entregues a um moderador. */
export type ModeratorParams = { model_responses: Mensagem[] };

/** Resultado aceito de um moderador. */
export type ModeratorResult = boolean | string;

/** Assinatura tipada dos decorators de preprocessing/postprocessing. */
export type PipelineDecorator = <
  This extends MicroApp,
  Return extends MaybePromise<PipelineResult>,
>(
  target: (this: This) => Return,
  context: ClassMethodDecoratorContext<This, (this: This) => Return>,
) => (this: This) => Return;

/** Assinatura tipada do decorator de moderador. */
export type ModeratorDecorator = <
  This extends MicroApp,
  Return extends MaybePromise<ModeratorResult>,
>(
  target: (this: This, params: ModeratorParams) => Return,
  context: ClassMethodDecoratorContext<
    This,
    (this: This, params: ModeratorParams) => Return
  >,
) => (this: This, params: ModeratorParams) => Return;

/** Assinatura tipada do decorator de AI Function. */
export type AiFunctionDecorator<T extends MicroApp> = <
  This extends T,
  Args extends [] | [params: object],
  Return extends MaybePromise<AiFunctionResult>,
>(
  target: (this: This, ...args: Args) => Return,
  context: ClassMethodDecoratorContext<
    This,
    (this: This, ...args: Args) => Return
  >,
) => (this: This, ...args: Args) => Return;

const MESSAGE_ORIGINS = new Set(["robo", "humano", "cliente", "tool"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isPipelineMessage(value: unknown): value is Mensagem {
  if (!isRecord(value) || !MESSAGE_ORIGINS.has(String(value.origem))) {
    return false;
  }
  const content = value.conteudo;
  if (!isRecord(content)) return false;
  return typeof content.texto === "string" ||
    typeof content.midia === "string" ||
    typeof content.audio === "string" || Array.isArray(content.tool_calls);
}

function assertPipelineOutput(
  value: unknown,
  decorator: string,
): asserts value is PipelineOutput {
  const items = Array.isArray(value) ? value : [value];
  if (
    items.some((item) => typeof item !== "string" && !isPipelineMessage(item))
  ) {
    throw new TypeError(
      `${decorator} deve retornar texto, Mensagem ou uma lista desses itens.`,
    );
  }
}

function validatePipelineResult(
  value: unknown,
  decorator: "preprocessing" | "postprocessing",
): PipelineResult {
  if (value === null || value === undefined) return value;
  if (
    Array.isArray(value) && value.length === 2 && typeof value[0] === "boolean"
  ) {
    assertPipelineOutput(value[1], decorator);
    return value as unknown as readonly [boolean, PipelineOutput];
  }
  assertPipelineOutput(value, decorator);
  return value;
}

function contractFailure(
  decorator: string,
  methodName: PropertyKey,
  error: unknown,
): readonly [true, string] {
  console.log(
    `Retorno inválido em @${decorator} ${String(methodName)}: ${
      error instanceof Error ? error.message : String(error)
    }`,
  );
  return [
    true,
    "Não foi possível concluir esta etapa por um retorno inválido do Microapp.",
  ] as const;
}

/**
 * Decorator que registra um método como etapa de pré-processamento no pipeline do MicroApp.
 * Métodos decorados são executados antes da IA executar AI functions e gerar a resposta. Eles ordenados pelo `tier` (prioridade).
 * @param tier - Nível de prioridade de execução no pré-processamento.
 */
export function preprocessing({ tier }: { tier: number }): PipelineDecorator {
  return function <
    This extends MicroApp,
    Return extends MaybePromise<PipelineResult>,
  >(
    target: (this: This) => Return,
    context: ClassMethodDecoratorContext<
      This,
      (this: This) => Return
    >,
  ): (this: This) => Return {
    MicroApp.__pipeline__.preprocessing[target.name] = {
      tier,
      fn: async (obj: This) => {
        const result = await target.call(obj);
        try {
          return validatePipelineResult(result, "preprocessing");
        } catch (error) {
          return contractFailure("preprocessing", context.name, error);
        }
      },
    };

    return target;
  };
}

/**
 * Decorator que registra um método como moderador no pipeline do MicroApp.
 * Moderadores são funções que avaliam a resposta da LLM e podem aprovar ou reprovar a resposta, fazendo com que a LLM gere a resposta novamente com as instruções especificadas.
 */
export function moderator(): ModeratorDecorator {
  return function <
    This extends MicroApp,
    Return extends MaybePromise<ModeratorResult>,
  >(
    target: (
      this: This,
      params: ModeratorParams,
    ) => Return,
    context: ClassMethodDecoratorContext<
      This,
      (this: This, params: ModeratorParams) => Return
    >,
  ): (this: This, params: ModeratorParams) => Return {
    MicroApp.__pipeline__.moderator[target.name] = {
      fn: async (obj: This, params: ModeratorParams) => {
        const result = await target.call(obj, params);
        if (typeof result === "boolean" || typeof result === "string") {
          return result;
        }
        console.log(
          `Retorno inválido em @moderator ${
            String(context.name)
          }: esperado boolean ou string.`,
        );
        return false;
      },
    };

    return target;
  };
}

/**
 * Tipo base de um parâmetro JSON Schema.
 */
export type AIParamType =
  | "string"
  | "number"
  | "integer"
  | "boolean"
  | "array"
  | "object";

/**
 * Um parâmetro de uma AI function.
 *
 * Para tipos primitivos, use o helper ``p`` (ex: ``p.string("desc")``).
 * Para sub-objetos, use ``p.object({ __description__, __when_to_call__, properties })``.
 * Para marcar como opcional, use ``.optional()`` (ex: ``p.integer("ID").optional()``).
 *
 * @example
 * ```ts
 * params: {
 *     acao: p.enum(["listar", "criar"], "Ação a executar."),
 *     listar: p.object({
 *         __description__: "Lista itens.",
 *         __when_to_call__: "Quando precisar listar.",
 *         properties: {
 *             pagina: p.integer("Página.").optional(),
 *         },
 *     }).optional(),
 * }
 * ```
 */
export type AIParam = {
  /** Tipo JSON Schema do parâmetro. */
  type?: AIParamType;
  /** Descrição no formato dunder. */
  __description__?: string;
  /** Descrição no formato legado. */
  description?: string;
  /** Valores permitidos para um parâmetro enumerado. */
  enum?: string[];
  /** Schema dos itens de um array. */
  items?: AIParam;
  /** Propriedades de um objeto. */
  properties?: Record<string, AIParam>;
  /** Propriedades obrigatórias de um objeto. */
  required?: string[];
  /** Contexto de uso no formato dunder. */
  __when_to_call__?: string;
  /** Define se o sub-objeto substitui integralmente o schema herdado. */
  __override__?: boolean;
  /** Marcador interno produzido por {@link p}. */
  _optional?: boolean;
  /** Retorna uma cópia do parâmetro marcada como opcional. */
  optional?: () => AIParam;
};

/** @internal Parâmetro de builder com o modificador opcional disponível. */
type AIParamBuilder = AIParam & {
  optional: () => AIParam;
};

/**
 * Configurações de sub-objeto para ``p.object()``.
 */
export type AIObjectConfig = {
  /** Descrição pública do sub-objeto. */
  __description__?: string;
  /** Contexto em que o sub-objeto deve ser preenchido. */
  __when_to_call__?: string;
  /** Define substituição total em vez de merge. */
  __override__?: boolean;
  /** Propriedades tipadas do sub-objeto. */
  properties?: Record<string, AIParam>;
};

/** Configuração de AI Function no formato dunder atual. */
export type AiFunctionDunderSettings = {
  __description__: string;
  __when_to_call__: string;
  __auto_moderate__?: boolean;
  __background__?: boolean;
  params?: Record<string, AIParam>;
  description?: never;
  whenToCall?: never;
  auto_moderate?: never;
  background?: never;
};

/** Configuração legada de AI Function preservada por compatibilidade. */
export type AiFunctionLegacySettings = {
  description: string;
  whenToCall: string;
  auto_moderate?: boolean;
  background?: boolean;
  params?: Record<string, AIParam>;
  __description__?: never;
  __when_to_call__?: never;
  __auto_moderate__?: never;
  __background__?: never;
};

/**
 * Configurações de uma AI function registrada no pipeline.
 *
 * Aceita o formato dunder atual ou o formato legado. Os dois formatos são
 * exclusivos e não podem ser combinados. Use `null` para desativar a função
 * dinamicamente.
 *
 * @example Formato atual
 * ```ts
 * @aiFunction(() => ({
 *   __description__: "Consulta itens.",
 *   __when_to_call__: "Quando precisar consultar itens.",
 *   params: { id: p.integer("ID do item.") },
 * }))
 * ```
 *
 * @example Formato legado
 * ```ts
 * @aiFunction(() => ({
 *   description: "Consulta itens.",
 *   whenToCall: "Quando precisar consultar itens.",
 *   params: { id: { type: "integer", description: "ID do item." } },
 * }))
 * ```
 */
export type AiFunctionSettings =
  | AiFunctionDunderSettings
  | AiFunctionLegacySettings
  | null;

// ═══════════════════════════════════════════════════════════════════════════
// Helper ``p`` — builders de tipo para AI function params
// ═══════════════════════════════════════════════════════════════════════════

function _withOptional(param: AIParam): AIParamBuilder {
  param.optional = () => ({ ...param, _optional: true, optional: undefined });
  return param as AIParamBuilder;
}

/**
 * Builders de tipo para parâmetros de AI functions.
 *
 * @example
 * ```ts
 * import { p } from "jsr:@virti/microapp-sdk@0.40.0";
 *
 * p.string("Nome do usuário.")
 * p.integer("Quantidade.").optional()
 * p.enum(["a", "b"], "Ação.")
 * p.array(p.string("Uma tag."), "Lista de tags.")
 * p.object({
 *     __description__: "Sub-objeto.",
 *     __when_to_call__: "Quando precisar.",
 *     properties: { campo: p.string("Desc.") },
 * }).optional()
 * ```
 */
export const p: {
  string(description: string): AIParamBuilder;
  integer(description: string): AIParamBuilder;
  number(description: string): AIParamBuilder;
  boolean(description: string): AIParamBuilder;
  enum(values: string[], description: string): AIParamBuilder;
  array(items: AIParam, description: string): AIParamBuilder;
  object(config: AIObjectConfig): AIParamBuilder;
} = {
  /** Parâmetro do tipo string. */
  string(description: string): AIParamBuilder {
    return _withOptional({ type: "string", __description__: description });
  },

  /** Parâmetro do tipo inteiro. */
  integer(description: string): AIParamBuilder {
    return _withOptional({ type: "integer", __description__: description });
  },

  /** Parâmetro do tipo numérico (float). */
  number(description: string): AIParamBuilder {
    return _withOptional({ type: "number", __description__: description });
  },

  /** Parâmetro do tipo booleano. */
  boolean(description: string): AIParamBuilder {
    return _withOptional({ type: "boolean", __description__: description });
  },

  /**
   * Parâmetro com valores fechados (enum).
   * Tipo inferido como string — não precisa declarar ``type``.
   */
  enum(values: string[], description: string): AIParamBuilder {
    return _withOptional({ enum: values, __description__: description });
  },

  /**
   * Parâmetro do tipo array.
   * @param items - Schema dos itens do array (ex: ``p.string()``).
   */
  array(items: AIParam, description: string): AIParamBuilder {
    // Limpa optional() do items se existir
    const cleanItems = { ...items };
    delete cleanItems.optional;
    delete cleanItems._optional;
    return _withOptional({
      type: "array",
      items: cleanItems,
      __description__: description,
    });
  },

  /**
   * Sub-objeto com metadados (description, when_to_call) e propriedades tipadas.
   *
   * @example
   * ```ts
   * p.object({
   *     __description__: "Lista robôs.",
   *     __when_to_call__: "Quando precisar listar.",
   *     __override__: false,  // substituição total (default: true = merge)
   *     properties: {
   *         id_robo: p.integer("ID.").optional(),
   *     },
   * })
   * ```
   */
  object(config: AIObjectConfig): AIParamBuilder {
    const param: AIParam = {
      type: "object",
      __description__: config.__description__,
      __when_to_call__: config.__when_to_call__,
    };
    if (config.__override__ !== undefined) {
      param.__override__ = config.__override__;
    }
    if (config.properties) {
      // Limpa optional() de cada property e calcula required
      const cleanProps: Record<string, AIParam> = {};
      const required: string[] = [];
      for (const [key, val] of Object.entries(config.properties)) {
        const clean = { ...val };
        const isOptional = clean._optional === true;
        delete clean.optional;
        delete clean._optional;
        cleanProps[key] = clean;
        if (!isOptional) {
          required.push(key);
        }
      }
      param.properties = cleanProps;
      if (required.length > 0) {
        param.required = required;
      }
    }
    return _withOptional(param);
  },
};

/**
 * Decorator que registra um método como uma AI function no pipeline do MicroApp.
 * AI functions são funções que a IA pode invocar autonomamente durante uma conversa.
 * Recebe uma função `setup` que retorna as configurações (descrição, quando chamar, parâmetros).
 * No `setup` podemos construir os parâmetros da AI function dinamicamente, usando por exemplo varsUser, infosUser, chamadas de API.
 * Erros de execução são capturados e retornados como mensagem de erro com um código identificador.
 * @param setup - Função que recebe a instância do MicroApp e retorna as configurações da AI function.
 */
export function aiFunction<T extends MicroApp>(
  setup: (
    instance: T,
  ) => AiFunctionSettings | Promise<AiFunctionSettings>,
): AiFunctionDecorator<T> {
  return function <
    This extends T,
    Args extends [] | [params: object],
    Return extends MaybePromise<AiFunctionResult>,
  >(
    target: (this: This, ...args: Args) => Return,
    _context: ClassMethodDecoratorContext<
      This,
      (this: This, ...args: Args) => Return
    >,
  ): (this: This, ...args: Args) => Return {
    MicroApp.__pipeline__.ai_function[target.name] = {
      setup,
      fn: async (obj: This, params: object) => {
        try {
          const result: unknown = await target.apply(
            obj,
            [params] as unknown as Args,
          );
          if (typeof result === "string") return result;
          if (
            Array.isArray(result) && result.length === 2 &&
            typeof result[0] === "boolean"
          ) {
            assertPipelineOutput(result[1], "aiFunction");
            return result as unknown as readonly [boolean, PipelineOutput];
          }
          throw new TypeError(
            "aiFunction deve retornar texto ou [interrompe, resposta].",
          );
        } catch (err) {
          const eid = crypto.randomUUID();
          const stack = err instanceof Error ? err.stack : undefined;
          console.log(
            `Erro ao executar a AI function ${target.name} (error_id=${eid}):\n${err}\n\n${stack}`,
          );
          return `Erro ao executar a AI function ${target.name}. Código de erro ${eid}`;
        }
      },
    };

    return target;
  };
}

/**
 * Decorator que registra um método como etapa de pós-processamento no pipeline do MicroApp.
 * Métodos decorados são executados após a LLM ter gerado a resposta e respondido o usuário. Eles são ordenados pelo `tier` (prioridade).
 * @param tier - Nível de prioridade de execução no pós-processamento.
 */
export function postprocessing({ tier }: { tier: number }): PipelineDecorator {
  return function <
    This extends MicroApp,
    Return extends MaybePromise<PipelineResult>,
  >(
    target: (this: This) => Return,
    context: ClassMethodDecoratorContext<
      This,
      (this: This) => Return
    >,
  ): (this: This) => Return {
    MicroApp.__pipeline__.postprocessing[target.name] = {
      tier,
      fn: async (obj: This) => {
        const result = await target.call(obj);
        try {
          return validatePipelineResult(result, "postprocessing");
        } catch (error) {
          return contractFailure("postprocessing", context.name, error);
        }
      },
    };

    return target;
  };
}

/**
 * Decorator que registra um método como exposto no pipeline do MicroApp.
 * Métodos expostos ficam disponíveis para serem chamados externamente, recebendo parâmetros arbitrários.
 */
export function exposed<T extends Function>(): any {
  return function (target: T, _context: any) {
    MicroApp.__pipeline__.exposed[target.name] = {
      fn: (obj: any, params: object) => (target.call(obj, params)),
    };

    return target;
  };
}

/**
 * Decorator que registra um método como handler HTTP público do microapp.
 * Auth Portal nao faz parte da superficie 0.40.
 */
export function api<T extends Function>(config: ApiDecoratorConfig): any {
  if (
    typeof config.path !== "string" || !config.path.startsWith("/") ||
    config.path.startsWith("//") || config.path.includes("://") ||
    config.path.includes("?") || config.path.includes("#")
  ) {
    throw new TypeError(
      "Path de API deve ser uma rota local iniciada por '/' e sem query ou fragmento.",
    );
  }
  if (!Array.isArray(config.methods) || config.methods.length === 0) {
    throw new TypeError("Methods de API devem formar uma lista não vazia.");
  }
  if (
    config.auth !== undefined && config.auth !== "public"
  ) {
    throw new TypeError(
      `Auth de API invalida: ${String(config.auth)}. Use "public".`,
    );
  }

  return function (target: T, _context: any) {
    MicroApp.__pipeline__.api[target.name] = {
      path: config.path,
      methods: config.methods,
      auth: undefined,
      fn: (obj: any, params: object) =>
        target.call(obj, ApiRequest.from(params as any)),
    };

    return target;
  };
}

function callThroughBridge(
  instance: any,
  functionName: string,
  params: any,
): Promise<any> {
  const contextId = MicroApp.__next_call_id__();

  return new Promise((resolve, reject) => {
    let settled = false;
    const release = () => {
      if (settled) return;
      settled = true;
      MicroApp.__release_call_id__(contextId);
    };
    MicroApp.__calls__.push({
      context_id: contextId,
      reject: (reason) => {
        release();
        reject(reason);
      },
      resolve: (value) => {
        release();
        resolve(value);
      },
    });

    try {
      MicroApp.__bridge__.call({
        context_id: contextId,
        microapp_name: instance.constructor.name,
        function_name: functionName,
        params,
        meta: instance.__meta__,
      });
    } catch (err) {
      const index = MicroApp.__calls__.findIndex((call) =>
        call.context_id === contextId
      );
      if (index !== -1) MicroApp.__calls__.splice(index, 1);
      release();
      reject(err);
    }
  });
}

/**
 * Decorator de método que intercepta a chamada original e a redireciona pela bridge do MicroApp.
 * Em vez de executar o método diretamente, envia a chamada pelo sistema de bridge (comunicação entre processos)
 * e retorna uma Promise que é resolvida quando a bridge responde.
 * Em modo MOCK (variável de ambiente `MOCK`), retorna o método original sem interceptação.
 */
export function wrapperMethod(
  target: any,
  context: ClassMethodDecoratorContext,
): any {
  if (Deno.env.get("MOCK")) {
    return target;
  }

  const functionName = String(context.name);

  return function (this: any, params: any) {
    return callThroughBridge(this, functionName, params);
  };
}

/** @internal Retorna o símbolo usado por wrappers que possuem preflight local. */
export function wrapperPreflight(): symbol {
  return Symbol.for("virti.wrapper.preflight");
}

/**
 * Decorator de classe que intercepta todos os métodos do prototype e os redireciona pela bridge do MicroApp.
 * Percorre todas as propriedades do prototype (exceto o constructor) e substitui cada método por
 * uma versão que envia a chamada pela bridge, retornando uma Promise resolvida pela resposta.
 * Em modo MOCK (variável de ambiente `MOCK`), retorna a classe original sem modificações.
 */
export function wrapper<T extends { prototype: any }>(
  target: T,
  _context: any,
): T {
  if (Deno.env.get("MOCK")) {
    return target;
  }

  const props = Object.getOwnPropertyNames(target.prototype);
  const preflight = target.prototype[wrapperPreflight()];

  for (const prop of props) {
    if (prop === "constructor") continue;

    const original = target.prototype[prop];
    if (typeof original !== "function") continue;

    target.prototype[prop] = function (params: any) {
      if (typeof preflight === "function") {
        preflight.call(this, prop, params);
      }
      return callThroughBridge(this, prop, params);
    };
  }

  return target;
}
