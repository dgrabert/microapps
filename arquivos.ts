import { wrapper } from "./decorators.ts";

/** Categorias de arquivo reconhecidas pelos helpers da SDK. */
export type TipoArquivo = "audio" | "imagem" | "documento" | "video";

/**
 * Um anexo (arquivo) presente na conversa ou enviado ao usuário.
 *
 * Abstração tipada sobre uma referência opaca: além da referência, traz nome
 * amigável, tipo, mimetype e tamanho quando disponíveis.
 */
export interface Anexo {
  /** Referência opaca do arquivo. */
  key: string;
  /** Nome de arquivo amigável (sem o prefixo uuid quando possível). */
  nome: string;
  /** Categoria do arquivo. */
  tipo: TipoArquivo;
  /** Mimetype, quando conhecido. */
  mimetype: string | null;
  /** Tamanho em bytes, quando conhecido. */
  tamanho: number | null;
  /** Origem da mensagem em que o anexo apareceu. */
  origem: "cliente" | "robo" | "humano" | "tool";
  /** Legenda associada ao arquivo, quando houver. */
  legenda: string | null;
  /** Timestamp ISO da mensagem, quando disponível. */
  timestamp: string | null;
}

/** Operacoes de baixo nivel para upload e acesso temporario a arquivos. */
@wrapper
export class GestorArquivos {
  /** @internal Arquivos mantidos pelo mock local. */
  _arquivos: Record<string, {
    tipo: TipoArquivo;
    data: string;
    nome_arquivo: string;
    legenda?: string;
    metadados?: Record<any, any>;
    publico?: boolean;
    mimetype?: string;
    tamanho_max_imagens?: number;
  }> = {};
  /** @internal Proximo identificador usado pelo mock local. */
  _proximo_id: number = 1;

  /** Envia conteudo base64 e retorna a referencia do arquivo armazenado. */
  upload_arquivo_base64(params: {
    tipo: TipoArquivo;
    data: string;
    nome_arquivo: string;
    legenda?: string;
    metadados?: Record<any, any>;
    publico?: boolean;
    mimetype?: string;
    tamanho_max_imagens?: number;
  }): Promise<string> {
    const key = `mock-arquivo-${this._proximo_id++}-${params.nome_arquivo}`;
    this._arquivos[key] = { ...params };
    return Promise.resolve(key);
  }

  /** Gera uma URL temporaria para acessar um arquivo. */
  gerar_url_presigned(params: {
    arquivo: string;
    publico?: boolean;
    validade_segundos?: number;
    cache?: boolean;
  }): Promise<string> {
    const validade = params.validade_segundos ?? 600;
    return Promise.resolve(
      `mock://arquivo/${params.arquivo}?validade=${validade}`,
    );
  }
}
