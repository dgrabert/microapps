import { wrapper } from "./decorators.ts";
import type { Anexo, TipoArquivo } from "./arquivos.ts";

/** Origens possíveis de uma mensagem da conversa. */
export type MensagemOrigem = "robo" | "humano" | "cliente" | "tool";
/** Tipos funcionais associados a uma mensagem. */
export type MensagemTipo =
  | "padrao"
  | "debug"
  | "aviso"
  | "template"
  | "instrucao"
  | "FollowUp";

/** Referência serializada a uma tool call presente no histórico. */
export type MensagemToolCall = {
  id?: string | null;
  function?: {
    name?: string | null;
    arguments?: string | null;
  } | null;
};

/** Mensagem contextual disponibilizada ao Microapp. */
export type Mensagem = {
  origem: MensagemOrigem;
  conteudo: {
    texto?: string | null;
    midia?: string | null;
    audio?: string | null;
    tool_calls?: MensagemToolCall[] | null;
  };
  spam?: boolean | null;
  tipo?: MensagemTipo | null;
  timestamp?: string | null;
  modelo?: string | null;
  id_user?: string | null;
  tracking?: Record<string, unknown> | null;
  tool_call_id?: string | null;
  metadados?: Record<string, unknown> | null;
  id_agendamento_prospeccao?: number | null;
  estado?: Record<string, unknown> | null;
};

/**
 * Contexto explícito de uma conversa em grupo.
 *
 * Só é retornado em conversas de grupo. Consumidores não devem inferir contexto
 * pelo formato dos IDs.
 */
export type GrupoContext = {
  id_grupo: string;
  nome_grupo: string;
  id_participante: string;
  nome_participante: string;
  reply_to_message_id: number | null;
  message_id_trigger: number | null;
  message_thread_id: string | null;
};

/** Identidades explícitas da conversa, em ordem estável. */
export type ConversaIds = [
  idRobo: number,
  idUsuario: string,
  idCanal: string | number | null,
  idGrupo: string | null,
];

/** Acesso ao histórico e ao contexto da conversa atual. */
@wrapper
export class Conversa {
  /** Identificador do robô atual. */
  idRobo: number = 123;
  /** Identificador externo do usuário atual. */
  idUsuario: string = "id_usuario";
  /** Identificador do canal atual, quando disponível. */
  idCanal: string | number | null = "id_canal";
  /** Identificador do grupo ou `null` em conversa privada. */
  idGrupo: string | null = null;
  /** @internal Contexto de grupo usado pelo mock. */
  _contextoGrupo: GrupoContext | null = null;
  /** @internal Nome do robô usado pelo mock. */
  _nomeRobo: string | null = null;
  /** @internal Resumo determinístico usado pelo mock. */
  _resumoFixture: string | undefined;
  /** Histórico disponível na instância atual. */
  mensagens: Mensagem[] = [
    {
      origem: "cliente",
      conteudo: {
        texto: "Olá, estou interessado em comprar",
      },
      timestamp: "1970-01-01T00:00:00+00:00",
    },
  ];

  /**
   * Retorna as identidades explícitas da conversa na ordem documentada.
   * Os dois primeiros itens preservam destructuring de versões anteriores.
   */
  ids(): Promise<ConversaIds> {
    return Promise.resolve([
      this.idRobo,
      this.idUsuario,
      this.idCanal,
      this.idGrupo,
    ]);
  }

  /** Retorna o contexto completo quando a conversa é de grupo. */
  contexto_grupo(): Promise<GrupoContext | null> {
    return Promise.resolve(this._contextoGrupo);
  }

  /** Converte o histórico disponível em texto para uso em prompts. */
  to_text(
    params: {
      backlog?: number;
      ignore_tools_msgs?: boolean;
      max_input_user?: number;
      tag_name?: string;
      remove_assistant_name?: boolean;
    } = {},
  ): Promise<string> {
    const validados: string[] = [];
    const buffers: Record<
      "robo" | "humano" | "cliente" | "instrucao",
      string[]
    > = {
      robo: [],
      humano: [],
      cliente: [],
      instrucao: [],
    };
    const toolCalls = new Map<
      string,
      { name?: string | null; arguments?: string | null }
    >();
    const backlog = params.backlog ?? 0;

    const flush = (origem: keyof typeof buffers): void => {
      const buffer = buffers[origem];
      if (buffer.length === 0) return;
      buffer.reverse();
      let conteudo = buffer.join("\n");
      if (origem === "cliente" && (params.max_input_user ?? 0) > 0) {
        conteudo = conteudo.slice(0, params.max_input_user);
      }
      if (origem === "robo" && params.remove_assistant_name && this._nomeRobo) {
        conteudo = conteudo.replace(
          new RegExp(`\\b${this._nomeRobo}\\b`, "gi"),
          "assistente",
        );
      }
      const prefixo = origem === "robo"
        ? "Assistente"
        : origem === "humano"
        ? "Assistente Humano"
        : origem === "cliente"
        ? "Usuário"
        : "Sistema";
      validados.push(`${prefixo}: ${conteudo}`);
      buffer.length = 0;
    };

    for (const mensagem of this.mensagens) {
      for (const toolCall of mensagem.conteudo.tool_calls ?? []) {
        if (toolCall.id && toolCall.function) {
          toolCalls.set(toolCall.id, toolCall.function);
        }
      }
    }

    for (const mensagem of this.mensagens.toReversed()) {
      if (backlog > 0 && validados.length === backlog) break;
      if (mensagem.tipo === "debug") continue;

      if (mensagem.origem === "cliente") {
        flush("robo");
        flush("humano");
        flush("instrucao");
        const conteudo = this._conteudoTexto(mensagem);
        if (conteudo !== null) buffers.cliente.push(conteudo);
        continue;
      }

      if (mensagem.origem === "robo") {
        flush("cliente");
        flush("humano");
        if (mensagem.tipo === "instrucao") {
          flush("robo");
          if (!mensagem.conteudo.texto) {
            throw new Error("Mensagem de instrucao sem conteudo de texto.");
          }
          buffers.instrucao.push(mensagem.conteudo.texto);
          continue;
        }
        flush("instrucao");
        if ((mensagem.conteudo.tool_calls?.length ?? 0) > 0) continue;
        const conteudo = this._conteudoTexto(mensagem);
        if (conteudo !== null) buffers.robo.push(conteudo);
        continue;
      }

      if (mensagem.origem === "humano") {
        flush("cliente");
        flush("robo");
        flush("instrucao");
        const conteudo = this._conteudoTexto(mensagem);
        if (conteudo !== null) buffers.humano.push(conteudo);
        continue;
      }

      if (params.ignore_tools_msgs ?? true) continue;
      flush("robo");
      flush("humano");
      flush("cliente");
      flush("instrucao");
      if (!mensagem.conteudo.texto || !mensagem.tool_call_id) {
        throw new Error("Mensagem tool sem conteudo de texto ou tool_call_id.");
      }
      const toolCall = toolCalls.get(mensagem.tool_call_id);
      if (!toolCall) continue;
      const argumentos = JSON.parse(toolCall.arguments ?? "");
      validados.push(
        `Assistente chamou função ou tool: ${toolCall.name} com os parametros ${
          this._pythonString(argumentos)
        } que retornou com a seguinte resposta: "${mensagem.conteudo.texto}"`,
      );
    }

    flush("robo");
    flush("humano");
    flush("cliente");
    flush("instrucao");
    if (backlog > 0 && validados.length > backlog) {
      validados.splice(backlog);
    }
    validados.reverse();
    if (!params.tag_name) return Promise.resolve(validados.join("\n"));
    return Promise.resolve(
      `<${params.tag_name}>\n\t${
        validados.join("\n\t")
      }\n</${params.tag_name}>\n`,
    );
  }

  /** Retorna o timestamp da interação mais recente da origem informada. */
  ultima_interacao(
    params: { origem?: MensagemOrigem } = {},
  ): Promise<string> {
    const origem = params.origem ?? "cliente";
    const mensagem = this.mensagens.findLast((m) => {
      return m.origem === origem;
    });
    if (!mensagem?.timestamp) {
      throw new Error("Timestamp da ultima interacao indisponivel.");
    }
    this._validarTimestamp(mensagem.timestamp);
    return Promise.resolve(mensagem.timestamp);
  }

  /**
   * Lista os anexos (arquivos) presentes na conversa, já resolvidos como
   * {@link Anexo} (key, nome, tipo, mimetype, tamanho). Por padrão traz só os
   * enviados pelo cliente. Midias que nao pertencem a conversa sao omitidas; no
   * mock, o resultado deriva de `this.mensagens`.
   */
  anexos(
    params: {
      origem?: "cliente" | "robo" | "humano" | "todos";
      tipo?: TipoArquivo;
    } = {},
  ): Promise<Anexo[]> {
    const origem = params.origem ?? "cliente";
    const out: Anexo[] = [];
    for (const m of this.mensagens) {
      if (m.tipo === "debug") continue;
      if (origem !== "todos" && m.origem !== origem) continue;
      for (
        const [key, contentType] of [
          [m.conteudo?.midia, null],
          [m.conteudo?.audio, "audio"],
        ] as const
      ) {
        if (!key) continue;
        const nome = (key.split(/[\\/]/).pop() || key).replace(
          /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}-/,
          "",
        );
        const ext = nome.includes(".")
          ? nome.split(".").pop()!.toLowerCase()
          : "";
        const tipo: TipoArquivo = contentType ??
          (["png", "jpg", "jpeg", "gif", "webp"].includes(ext)
            ? "imagem"
            : ["mp3", "ogg", "wav", "m4a"].includes(ext)
            ? "audio"
            : ["mp4", "mov", "webm"].includes(ext)
            ? "video"
            : "documento");
        if (params.tipo && tipo !== params.tipo) continue;
        out.push({
          key,
          nome,
          tipo,
          mimetype: null,
          tamanho: null,
          origem: m.origem as Anexo["origem"],
          legenda: null,
          timestamp: m.timestamp ?? null,
        });
      }
    }
    return Promise.resolve(out);
  }

  /** Acrescenta uma mensagem ao contexto atual. */
  append(params: { mensagem: Mensagem }): Promise<void> {
    this.mensagens.push(params.mensagem);
    return Promise.resolve();
  }

  /** Acrescenta várias mensagens ao contexto atual. */
  concat(p: { mensagens: Mensagem[] }): Promise<void> {
    this.mensagens = this.mensagens.concat(p.mensagens);
    return Promise.resolve();
  }

  /** Indica se o histórico disponível contém mensagem marcada como spam. */
  is_spam(): Promise<boolean> {
    return Promise.resolve(this.mensagens.some((mensagem) => mensagem.spam));
  }

  /** Retorna a mensagem mais recente da origem informada. */
  get_last_message(
    p: { origem?: MensagemOrigem } = {},
  ): Promise<Mensagem | null> {
    const origem = p.origem ?? "cliente";
    return Promise.resolve(
      this.mensagens.findLast((mensagem) => mensagem.origem === origem) ?? null,
    );
  }

  /** Retorna o bloco consecutivo mais recente de uma origem. */
  pega_ultimo_bloco(params: {
    origem: MensagemOrigem;
    incluir_tools?: boolean;
    ignorar_msgs_debug?: boolean;
  }): Promise<Mensagem[]> {
    const bloco: Mensagem[] = [];
    for (let i = this.mensagens.length - 1; i >= 0; i--) {
      const mensagem = this.mensagens[i];
      if ((params.ignorar_msgs_debug ?? true) && mensagem.tipo === "debug") {
        continue;
      }
      if (
        mensagem.origem !== params.origem &&
        !(params.incluir_tools && mensagem.origem === "tool")
      ) {
        if (bloco.length === 0) continue;
        break;
      }
      bloco.unshift(mensagem);
    }
    return Promise.resolve(bloco);
  }

  /** Indica se a conversa está na primeira mensagem do usuário. */
  primeira_msg_do_cliente(): Promise<boolean> {
    return Promise.resolve(
      this.mensagens.filter((m) => m.origem === "cliente").length <= 1,
    );
  }

  /** Retorna a última mensagem não debug da origem informada. */
  ultima_mensagem_origem(
    params: { origem?: MensagemOrigem } = {},
  ): Promise<Mensagem | null> {
    const origem = params.origem ?? "cliente";
    return Promise.resolve(
      this.mensagens.findLast((mensagem) =>
        mensagem.origem === origem && mensagem.tipo !== "debug"
      ) ?? null,
    );
  }

  /** Retorna as mensagens disponíveis, omitindo debug por padrão. */
  pega_todas_mensagens(
    params: { ignore_debug_msgs?: boolean } = { ignore_debug_msgs: true },
  ): Promise<Mensagem[]> {
    if (params.ignore_debug_msgs ?? true) {
      return Promise.resolve(this.mensagens.filter((m) => m.tipo !== "debug"));
    }
    return Promise.resolve(this.mensagens);
  }

  /** Produz um resumo conforme a implementação ou fixture do runtime. */
  resumir(_p: {
    acontecimento?: string;
    incluir_historico?: boolean;
    instrucao_extra?: string;
  } = {}): Promise<string> {
    if (this._resumoFixture === undefined) {
      return Promise.reject(
        new Error("Fixture de Conversa.resumir indisponivel no mock."),
      );
    }
    return Promise.resolve(this._resumoFixture);
  }

  /** @internal Extrai o texto representativo de uma mensagem. */
  private _conteudoTexto(mensagem: Mensagem): string | null {
    if (mensagem.conteudo.texto) return mensagem.conteudo.texto;
    if (mensagem.conteudo.audio) return "[audio sem transcricao]";
    if (mensagem.conteudo.midia) return "[midia sem texto]";
    return null;
  }

  /** @internal Rejeita timestamps sem timezone ou offset explícito. */
  private _validarTimestamp(timestamp: string): void {
    if (
      !/(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp) ||
      Number.isNaN(Date.parse(timestamp))
    ) {
      throw new Error("Timestamp deve incluir timezone ou offset explicito.");
    }
  }

  /** @internal Formata valores para a representação textual legada. */
  private _pythonString(value: unknown): string {
    if (value === null) return "None";
    if (value === true) return "True";
    if (value === false) return "False";
    if (typeof value === "string") return `'${value}'`;
    if (Array.isArray(value)) {
      return `[${value.map((item) => this._pythonString(item)).join(", ")}]`;
    }
    if (typeof value === "object") {
      const entries = Object.entries(value as Record<string, unknown>).map(
        ([key, item]) => `'${key}': ${this._pythonString(item)}`,
      );
      return `{${entries.join(", ")}}`;
    }
    return String(value);
  }
}
