/**
 * MicroAppUtils — Utilidades comuns para micro apps TypeScript.
 *
 * Acessível via `this.utils` no micro app.
 *
 * @example
 * ```ts
 * const limpo = await this.utils.sanitize({ value: "" });
 * const valido = await this.utils.validar_email({ email: "a@b.com" });
 * const tel = await this.utils.validar_telefone({ telefone: "11999999999" });
 * const agora = await this.utils.now_br();           // datetime Brasília
 * ```
 */

import { wrapper } from "./decorators.ts";

/** Utilitários gerais disponibilizados no contexto do Microapp. */
@wrapper
export class MicroAppUtils {
  /** Converte valores vazios suportados em `null`. */
  sanitize({ value }: { value: unknown }): Promise<unknown> {
    if (typeof value === "string" && value.trim() === "") {
      return Promise.resolve(null);
    }
    if (
      (Array.isArray(value) || this.isPlainObject(value)) &&
      Object.keys(value).length === 0
    ) return Promise.resolve(null);
    if (typeof value === "number" && Number.isInteger(value) && value === 0) {
      return Promise.resolve(null);
    }
    return Promise.resolve(value);
  }

  /** Remove de um objeto os campos considerados vazios por {@link sanitize}. */
  sanitize_dict(
    { d }: { d: Record<string, unknown> },
  ): Promise<Record<string, unknown>> {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(d)) {
      if (this.sanitizeSync(value) !== null) result[key] = value;
    }
    return Promise.resolve(result);
  }

  /** Valida a forma básica de um endereço de e-mail. */
  validar_email({ email }: { email: string }): Promise<boolean> {
    return Promise.resolve(
      /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email.trim()),
    );
  }

  /** Normaliza um telefone brasileiro ou retorna `null` quando inválido. */
  validar_telefone(
    { telefone }: { telefone: string },
  ): Promise<string | null> {
    let digits = telefone.trim().replace(/\D/g, "");
    if (digits.startsWith("0")) digits = digits.slice(1);
    if (digits.length === 10 || digits.length === 11) {
      digits = `55${digits}`;
    }
    if (
      (digits.length !== 12 && digits.length !== 13) ||
      !digits.startsWith("55")
    ) {
      return Promise.resolve(null);
    }
    return Promise.resolve(`+${digits}`);
  }

  /** Valida a forma textual de um UUID. */
  validar_uuid({ value }: { value: string }): Promise<boolean> {
    return Promise.resolve(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
        .test(value.trim()),
    );
  }

  /** Valida os dígitos verificadores de um CPF. */
  validar_cpf({ cpf }: { cpf: string }): Promise<boolean> {
    const digits = cpf.trim().replace(/\D/g, "");
    if (digits.length !== 11 || /^(\d)\1+$/.test(digits)) {
      return Promise.resolve(false);
    }
    const calc = (length: number) => {
      let sum = 0;
      for (let i = 0; i < length; i++) {
        sum += Number(digits[i]) * (length + 1 - i);
      }
      const rest = (sum * 10) % 11;
      return rest === 10 ? 0 : rest;
    };
    return Promise.resolve(
      calc(9) === Number(digits[9]) && calc(10) === Number(digits[10]),
    );
  }

  /** Valida os dígitos verificadores de um CNPJ. */
  validar_cnpj({ cnpj }: { cnpj: string }): Promise<boolean> {
    const digits = cnpj.trim().replace(/\D/g, "");
    if (digits.length !== 14 || /^(\d)\1+$/.test(digits)) {
      return Promise.resolve(false);
    }
    const calc = (length: number) => {
      const weights = length === 12
        ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
        : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      const sum = weights.reduce(
        (acc, weight, index) => acc + Number(digits[index]) * weight,
        0,
      );
      const rest = sum % 11;
      return rest < 2 ? 0 : 11 - rest;
    };
    return Promise.resolve(
      calc(12) === Number(digits[12]) && calc(13) === Number(digits[13]),
    );
  }

  /** Remove marcas de acentuação de um texto. */
  remover_acentos({ texto }: { texto: string }): Promise<string> {
    return Promise.resolve(this.removeAcentos(texto));
  }

  /** Trunca um texto no limite solicitado e aplica o sufixo configurado. */
  truncar(
    { texto, max_chars = 1000, sufixo = "..." }: {
      texto: string;
      max_chars?: number;
      sufixo?: string;
    },
  ): Promise<string> {
    if (texto.length <= max_chars) {
      return Promise.resolve(texto);
    }
    return Promise.resolve(
      `${texto.slice(0, max_chars - sufixo.length)}${sufixo}`,
    );
  }

  /** Converte um texto em slug ASCII minúsculo. */
  slugify({ texto }: { texto: string }): Promise<string> {
    return Promise.resolve(
      this.removeAcentos(texto)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/[\s_]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, ""),
    );
  }

  /** Retorna a data e hora atual com offset explícito de Brasília. */
  now_br(): Promise<string> {
    return Promise.resolve(
      new Date().toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" })
        .replace(" ", "T") + "-03:00",
    );
  }

  /** Converte formatos aceitos em ISO 8601 com offset ou retorna `null`. */
  parse_date({ texto }: { texto: string }): Promise<string | null> {
    const value = texto.trim();
    const br = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    if (br) {
      const year = Number(br[3]) + (br[3].length === 2 ? 2000 : 0);
      const date = this.buildDate(
        year,
        Number(br[2]),
        Number(br[1]),
        "-03:00",
      );
      return Promise.resolve(date);
    }
    const isoDate = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoDate) {
      return Promise.resolve(this.buildDate(
        Number(isoDate[1]),
        Number(isoDate[2]),
        Number(isoDate[3]),
        "-03:00",
      ));
    }
    const isoDateTime = value.match(
      /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})?$/,
    );
    if (isoDateTime) {
      const [
        ,
        year,
        month,
        day,
        hour,
        minute,
        second = "00",
        fraction = "",
        offset = "",
      ] = isoDateTime;
      if (
        !offset ||
        this.buildDate(Number(year), Number(month), Number(day), "") === null ||
        Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59
      ) {
        return Promise.resolve(null);
      }
      const micros = fraction.slice(1).padEnd(6, "0");
      const normalizedFraction = micros && Number(micros) !== 0
        ? `.${micros}`
        : "";
      const candidate =
        `${year}-${month}-${day}T${hour}:${minute}:${second}${normalizedFraction}${offset}`;
      if (Number.isNaN(Date.parse(candidate))) {
        return Promise.resolve(null);
      }
      return Promise.resolve(candidate.replace(/Z$/, "+00:00"));
    }
    return Promise.resolve(null);
  }

  /** Formata uma data válida para apresentação em português do Brasil. */
  async formatar_data_br({ dt }: { dt: string | null }): Promise<string> {
    if (!dt) return "";
    const parsed = await this.parse_date({ texto: dt });
    if (!parsed) return "";
    const date = new Date(parsed);
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    return date.toLocaleString("pt-BR", {
      timeZone: "America/Sao_Paulo",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).replace(",", "");
  }

  /** Calcula a similaridade de cosseno entre vetores de mesmo tamanho. */
  cosine_similarity(
    { a, b }: { a: number[]; b: number[] },
  ): Promise<number> {
    if (a.length !== b.length || a.length === 0) {
      return Promise.resolve(0);
    }
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] ** 2;
      normB += b[i] ** 2;
    }
    if (normA === 0 || normB === 0) {
      return Promise.resolve(0);
    }
    return Promise.resolve(dot / (Math.sqrt(normA) * Math.sqrt(normB)));
  }

  /** @internal Implementa a sanitização sem atravessar a bridge. */
  private sanitizeSync(value: unknown): unknown {
    if (typeof value === "string" && value.trim() === "") return null;
    if (
      (Array.isArray(value) || this.isPlainObject(value)) &&
      Object.keys(value).length === 0
    ) return null;
    if (typeof value === "number" && Number.isInteger(value) && value === 0) {
      return null;
    }
    return value;
  }

  /** @internal Identifica objetos simples. */
  private isPlainObject(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  /** @internal Monta uma data civil válida com offset explícito. */
  private buildDate(
    year: number,
    month: number,
    day: number,
    offset: "" | "-03:00",
  ): string | null {
    const time = Date.UTC(year, month - 1, day);
    const date = new Date(time);
    if (
      date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) return null;
    const y = String(year).padStart(4, "0");
    const m = String(month).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${y}-${m}-${d}T00:00:00${offset}`;
  }

  /** @internal Remove marcas de acentuação sem atravessar a bridge. */
  private removeAcentos(texto: string): string {
    return texto.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  }
}
