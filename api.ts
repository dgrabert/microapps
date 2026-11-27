/** Método HTTP aceito por uma rota de Microapp. */
export type ApiMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "HEAD"
  | "OPTIONS";

/** Autenticação disponível para novas rotas na SDK 0.40. */
export type ApiAuth = "public";

/** Configuração estática de uma rota declarada com `@api`. */
export type ApiDecoratorConfig = {
  path: string;
  methods: ApiMethod[];
  auth?: ApiAuth;
};

/** Dados serializados usados para construir uma {@link ApiRequest}. */
export type ApiRequestInit = {
  requestId: string;
  method: ApiMethod | string;
  path: string;
  query?: Record<string, string | string[]>;
  headers?: Record<string, string>;
  contentType?: string | null;
  contentLength?: number;
  bodyText?: string | null;
  bodyBase64?: string | null;
  idRobo: number;
  idMicroapp: number;
  idUsuario?: string | null;
};

/** Coleção case-insensitive de headers recebidos pela rota. */
export class ApiHeaders {
  private values = new Map<string, string>();

  /** Cria a coleção a partir dos headers serializados. */
  constructor(headers: Record<string, string> = {}) {
    for (const [key, value] of Object.entries(headers)) {
      this.values.set(key.toLowerCase(), value);
    }
  }

  /** Obtém um header sem diferenciar maiúsculas de minúsculas. */
  get(name: string): string | null {
    return this.values.get(name.toLowerCase()) ?? null;
  }

  /** Informa se um header está presente. */
  has(name: string): boolean {
    return this.values.has(name.toLowerCase());
  }

  /** Retorna uma cópia serializável dos headers normalizados. */
  toJSON(): Record<string, string> {
    return Object.fromEntries(this.values.entries());
  }
}

/** Parâmetros de query recebidos pela rota. */
export class ApiQuery {
  private values: Record<string, string | string[]>;

  /** Cria a coleção a partir da query serializada. */
  constructor(query: Record<string, string | string[]> = {}) {
    this.values = { ...query };
  }

  /** Obtém o primeiro valor do parâmetro. */
  get(name: string): string | null {
    const value = this.values[name];
    if (Array.isArray(value)) return value[0] ?? null;
    return value ?? null;
  }

  /** Obtém todos os valores do parâmetro. */
  getAll(name: string): string[] {
    const value = this.values[name];
    if (Array.isArray(value)) return value;
    return value === undefined ? [] : [value];
  }

  /** Retorna uma cópia serializável da query. */
  toJSON(): Record<string, string | string[]> {
    return { ...this.values };
  }
}

function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function bytesToBase64(value: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < value.length; i += chunkSize) {
    binary += String.fromCharCode(...value.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/** Requisição HTTP entregue a um handler `@api`. */
export class ApiRequest {
  /** Identificador da requisição. */
  requestId: string;
  /** Método HTTP normalizado em maiúsculas. */
  method: ApiMethod | string;
  /** Caminho local solicitado. */
  path: string;
  /** Parâmetros de query. */
  query: ApiQuery;
  /** Headers da requisição. */
  headers: ApiHeaders;
  /** Content-Type recebido, quando informado. */
  contentType: string | null;
  /** Tamanho declarado do corpo em bytes. */
  contentLength: number;
  /** Identificador do robô que recebeu a requisição. */
  idRobo: number;
  /** Identificador do Microapp executado. */
  idMicroapp: number;
  /** Identificador do usuário quando o contexto o fornece. */
  idUsuario: string | null;
  private bodyTextValue: string | null;
  private bodyBase64Value: string | null;

  /** Cria uma requisição a partir do payload serializado da bridge. */
  constructor(init: ApiRequestInit) {
    this.requestId = init.requestId;
    this.method = init.method.toUpperCase();
    this.path = init.path;
    this.query = new ApiQuery(init.query ?? {});
    this.headers = new ApiHeaders(init.headers ?? {});
    this.contentType = init.contentType ?? null;
    this.contentLength = init.contentLength ?? 0;
    this.idRobo = init.idRobo;
    this.idMicroapp = init.idMicroapp;
    this.idUsuario = init.idUsuario ?? null;
    this.bodyTextValue = init.bodyText ?? null;
    this.bodyBase64Value = init.bodyBase64 ?? null;
  }

  /** Preserva instâncias existentes ou converte o payload serializado. */
  static from(value: ApiRequest | ApiRequestInit): ApiRequest {
    if (value instanceof ApiRequest) return value;
    return new ApiRequest(value);
  }

  /** Lê o corpo como texto. */
  // deno-lint-ignore require-await -- mirrors the asynchronous Request API.
  async text(): Promise<string> {
    if (this.bodyTextValue !== null) return this.bodyTextValue;
    if (this.bodyBase64Value === null) return "";
    return new TextDecoder().decode(base64ToBytes(this.bodyBase64Value));
  }

  /** Decodifica o corpo como JSON, retornando `null` para corpo vazio. */
  async json(): Promise<unknown> {
    const body = await this.text();
    if (!body) return null;
    return JSON.parse(body);
  }

  /** Lê o corpo como bytes em um novo buffer. */
  // deno-lint-ignore require-await -- mirrors the asynchronous Request API.
  async arrayBuffer(): Promise<ArrayBuffer> {
    if (this.bodyBase64Value !== null) {
      const bytes = base64ToBytes(this.bodyBase64Value);
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      return copy.buffer;
    }
    const bytes = new TextEncoder().encode(this.bodyTextValue ?? "");
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return copy.buffer;
  }
}

/** Opções comuns para construir uma {@link ApiResponse}. */
export type ApiResponseInit = {
  status?: number;
  headers?: Record<string, string>;
  contentType?: string;
};

/** Resposta serializável devolvida por um handler `@api`. */
export class ApiResponse {
  /** Marcador reconhecido pelo runtime da bridge. */
  __virti_api_response: true = true;
  /** Tipo de resposta ou sinal de troca de usuário. */
  type: "response" | "as_user";
  /** Status HTTP. */
  status: number;
  /** Headers HTTP da resposta. */
  headers: Record<string, string>;
  /** Codificação usada no campo {@link ApiResponse.body}. */
  bodyType: "json" | "text" | "base64" | "empty";
  /** Corpo serializado da resposta. */
  body: unknown;
  /** Usuário alvo quando `type` é `as_user`. */
  idUsuario?: string;

  private constructor(params: {
    type: "response" | "as_user";
    status?: number;
    headers?: Record<string, string>;
    bodyType?: "json" | "text" | "base64" | "empty";
    body?: unknown;
    idUsuario?: string;
  }) {
    this.type = params.type;
    this.status = params.status ?? 200;
    this.headers = params.headers ?? {};
    this.bodyType = params.bodyType ?? "empty";
    this.body = params.body ?? null;
    this.idUsuario = params.idUsuario;
  }

  /** Cria uma resposta JSON. */
  static json(body: unknown, init: ApiResponseInit = {}): ApiResponse {
    return new ApiResponse({
      type: "response",
      status: init.status,
      headers: {
        "content-type": init.contentType ?? "application/json; charset=utf-8",
        ...(init.headers ?? {}),
      },
      bodyType: "json",
      body,
    });
  }

  /** Cria uma resposta textual. */
  static text(body: string, init: ApiResponseInit = {}): ApiResponse {
    return new ApiResponse({
      type: "response",
      status: init.status,
      headers: {
        "content-type": init.contentType ?? "text/plain; charset=utf-8",
        ...(init.headers ?? {}),
      },
      bodyType: "text",
      body,
    });
  }

  /** Cria uma resposta sem corpo. */
  static empty(init: ApiResponseInit = {}): ApiResponse {
    return new ApiResponse({
      type: "response",
      status: init.status ?? 204,
      headers: init.headers,
      bodyType: "empty",
    });
  }

  /** Cria uma resposta binária codificada em base64 para a bridge. */
  static binary(
    body: Uint8Array | ArrayBuffer,
    init: ApiResponseInit = {},
  ): ApiResponse {
    const bytes = body instanceof Uint8Array ? body : new Uint8Array(body);
    return new ApiResponse({
      type: "response",
      status: init.status,
      headers: {
        "content-type": init.contentType ?? "application/octet-stream",
        ...(init.headers ?? {}),
      },
      bodyType: "base64",
      body: bytesToBase64(bytes),
    });
  }

  /** Cria o sinal de continuação da execução como outro usuário. */
  static asUser(idUsuario: string): ApiResponse {
    return new ApiResponse({
      type: "as_user",
      status: 204,
      bodyType: "empty",
      idUsuario,
    });
  }
}
