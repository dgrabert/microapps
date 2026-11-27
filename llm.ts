import { wrapper } from "./decorators.ts";

/** Papel de uma mensagem enviada ao modelo. */
export type PapelMensagemLLM =
  | "assistant"
  | "user"
  | "function"
  | "system"
  | "tool"
  | "developer";

/** Bloco textual de uma mensagem multimodal. */
export type BlocoTextoLLM = {
  type: "text";
  text: string;
};

/** Bloco de imagem de uma mensagem multimodal. */
export type BlocoImagemLLM = {
  type: "image_url";
  image_url: {
    url: string;
    detail?: "auto" | "low" | "high";
  };
};

/** Bloco aceito no conteúdo multimodal de uma mensagem. */
export type BlocoConteudoLLM = BlocoTextoLLM | BlocoImagemLLM;

/** Chamada de função solicitada pelo modelo. */
export type ToolCallLLM = {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
};

/** Definição de uma função disponível para chamada pelo modelo. */
export type ToolLLM = {
  type: "function";
  function: {
    name: string;
    description?: string;
    parameters?: Record<string, unknown>;
    strict?: boolean;
  };
};

/** Formato estruturado solicitado ao modelo. */
export type FormatoRespostaLLM = Record<string, unknown>;

/** Mensagem no formato aceito pelo wrapper de LLM. */
export type MensagemLLM = {
  role: PapelMensagemLLM;
  content?: string | BlocoConteudoLLM[];
  tool_calls?: ToolCallLLM[];
  tool_call_id?: string;
};

/**
 * Resultado de uma chamada ao modelo: conteúdo, motivo e chamadas de tools.
 * A lista de tool calls é vazia quando o modelo não solicita ferramentas.
 */
export type ResultadoLLM = [
  content: string | null,
  finishReason: string,
  toolCalls: ToolCallLLM[],
];

/** Parâmetros aceitos por {@link GPT.run}. */
export type ExecutarLLMParams = {
  mensagens: MensagemLLM[];
  tools?: ToolLLM[];
  response_format?: FormatoRespostaLLM;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isToolCall(value: unknown): value is ToolCallLLM {
  if (!isRecord(value) || value.type !== "function") return false;
  const fn = value.function;
  return typeof value.id === "string" && isRecord(fn) &&
    typeof fn.name === "string" && typeof fn.arguments === "string";
}

function validateMockResponse(value: unknown): asserts value is ResultadoLLM {
  if (
    !Array.isArray(value) || value.length !== 3 ||
    (value[0] !== null && typeof value[0] !== "string") ||
    typeof value[1] !== "string" ||
    (!Array.isArray(value[2]) || !value[2].every(isToolCall))
  ) {
    throw new TypeError("resposta_mock deve ser um ResultadoLLM válido.");
  }
}

/** Wrapper público para chamadas aos modelos de linguagem. */
@wrapper
export class GPT {
  /** Modelo selecionado para a próxima chamada. */
  modelo: string = "mock";

  /** Fixture determinística usada apenas pelo wrapper em modo mock. */
  resposta_mock?: ResultadoLLM;

  /**
   * Define o modelo LLM a ser utilizado.
   *
   * @param modelo - Nome do modelo a ser utilizado (ex: "gpt-4o-mini")
   */
  // deno-lint-ignore require-await -- real wrappers are asynchronous.
  async set_modelo({ modelo }: { modelo: string }): Promise<void> {
    this.modelo = modelo;
  }

  /**
   * Executa uma chamada ao LLM e retorna a resposta.
   *
   * `tools` e `response_format` não podem ser enviados simultaneamente.
   *
   * @param mensagens - Lista não vazia de mensagens para enviar ao LLM
   * @param tools - Lista opcional de ferramentas que o LLM pode usar
   * @param response_format - Especificação opcional do formato da resposta
   * @returns Conteúdo nullable, razão de finalização e chamadas de ferramentas
   */
  // deno-lint-ignore require-await -- real wrappers are asynchronous.
  async run({
    mensagens,
    tools = [],
    response_format = {},
  }: ExecutarLLMParams): Promise<ResultadoLLM> {
    if (!Array.isArray(mensagens) || mensagens.length === 0) {
      throw new TypeError("O campo mensagens não pode estar vazio.");
    }
    if (!Array.isArray(tools) || !isRecord(response_format)) {
      throw new TypeError("Parâmetros de LLM inválidos.");
    }
    if (tools.length > 0 && Object.keys(response_format).length > 0) {
      throw new TypeError(
        "Campos inválidos: 'tools' e 'response_format' não devem estar preenchidos simultaneamente.",
      );
    }
    if (this.resposta_mock !== undefined) {
      validateMockResponse(this.resposta_mock);
      return structuredClone(this.resposta_mock);
    }
    const content = mensagens.findLast((mensagem) =>
      mensagem.content !== undefined
    )?.content;
    const texto = typeof content === "string"
      ? content
      : content === undefined
      ? ""
      : JSON.stringify(content);
    return [`mock(${this.modelo}): ${texto}`, "stop", []];
  }

  /**
   * Realiza um processo de votação usando múltiplas chamadas LLM para determinar consenso.
   *
   * @param num_votos - Número de votos a coletar (deve ser ímpar)
   * @param mensagem_sistema - Mensagem do sistema contendo critérios de votação
   * @param mensagens_a_apurar - Mensagens a serem avaliadas
   * @param resposta_padrao - Resposta padrão se incerto (true/false)
   * @param cadeia_pensamentos - Se deve incluir cadeia de pensamentos na resposta
   * @returns Booleano indicando se a votação foi aprovada
   */
  // deno-lint-ignore require-await -- real wrappers are asynchronous.
  async votar({
    num_votos,
    mensagem_sistema,
    mensagens_a_apurar,
    resposta_padrao = false,
    cadeia_pensamentos = false,
  }: {
    num_votos: number;
    mensagem_sistema: string;
    mensagens_a_apurar: string;
    resposta_padrao?: boolean;
    cadeia_pensamentos?: boolean;
  }): Promise<boolean> {
    void num_votos;
    void mensagem_sistema;
    void mensagens_a_apurar;
    void cadeia_pensamentos;
    return resposta_padrao;
  }
}
