import { wrapper } from "./decorators.ts";
import type {
  StateDeleteParams,
  StateSetParams,
  StateUpdateParams,
} from "./infosUser.ts";

/** Estado textual persistente do usuario atual. */
@wrapper
export class VarsUser {
  /** @internal Dados mantidos pelo mock local. */
  _dados: Record<string, string> = {};

  /** Retorna o valor de uma chave ou `null` quando ela nao existe. */
  async get(p: { chave: string }): Promise<string | null> {
    await Promise.resolve();
    this._validarChave(p.chave);
    return Object.hasOwn(this._dados, p.chave) ? this._dados[p.chave] : null;
  }

  /** Retorna uma copia de todas as variaveis do usuario. */
  async get_all(): Promise<Record<string, string>> {
    await Promise.resolve();
    return { ...this._dados };
  }

  /** Retorna as chaves existentes. */
  async get_all_keys(): Promise<string[]> {
    await Promise.resolve();
    return Object.keys(this._dados);
  }

  /** Grava uma string, opcionalmente condicionada ao estado atual. */
  async set(p: StateSetParams<string>): Promise<boolean> {
    await Promise.resolve();
    this._validarChave(p.chave);
    this._validarString(p.chave, p.conteudo);
    this._validarExpectativas(
      Object.hasOwn(p, "expected_conteudo")
        ? { [p.chave]: p.expected_conteudo as string }
        : {},
      p.expected_ausente ? [p.chave] : [],
    );
    if (
      Object.hasOwn(p, "expected_conteudo") &&
      (!Object.hasOwn(this._dados, p.chave) ||
        this._dados[p.chave] !== p.expected_conteudo)
    ) return false;
    if (p.expected_ausente && Object.hasOwn(this._dados, p.chave)) {
      return false;
    }
    this._dados[p.chave] = p.conteudo;
    return true;
  }

  /** Atualiza varias strings atomicamente. */
  async update(p: StateUpdateParams<string>): Promise<boolean> {
    await Promise.resolve();
    for (const [chave, conteudo] of Object.entries(p.update_dict)) {
      this._validarChave(chave);
      this._validarString(chave, conteudo);
    }
    const esperados = p.expected_conteudos ?? {};
    for (const [chave, conteudo] of Object.entries(esperados)) {
      this._validarString(chave, conteudo);
    }
    const ausentes = p.expected_ausentes ?? [];
    this._validarExpectativas(esperados, ausentes);
    if (!this._expectativasConferem(esperados, ausentes)) {
      return false;
    }
    Object.assign(this._dados, p.update_dict);
    return true;
  }

  /** Remove uma ou varias chaves, respeitando as condicoes informadas. */
  async delete(p: StateDeleteParams<string>): Promise<boolean> {
    await Promise.resolve();
    const chaves = Array.isArray(p.chave) ? p.chave : [p.chave];
    chaves.forEach((chave) => this._validarChave(chave));
    let esperados: Record<string, string> = {};
    if (Object.hasOwn(p, "expected_conteudo")) {
      if (Array.isArray(p.chave)) {
        if (
          p.expected_conteudo === null ||
          typeof p.expected_conteudo !== "object" ||
          Array.isArray(p.expected_conteudo)
        ) {
          throw new TypeError(
            "expected_conteudo deve ser um objeto ao deletar uma lista de chaves.",
          );
        }
        esperados = p.expected_conteudo as Record<string, string>;
      } else {
        this._validarString(p.chave, p.expected_conteudo);
        esperados = { [p.chave]: p.expected_conteudo };
      }
    }
    for (const [chave, conteudo] of Object.entries(esperados)) {
      this._validarString(chave, conteudo);
    }
    const ausentes = p.expected_ausente === true
      ? chaves
      : Array.isArray(p.expected_ausente)
      ? p.expected_ausente
      : [];
    this._validarExpectativas(esperados, ausentes);
    if (!this._expectativasConferem(esperados, ausentes)) {
      return false;
    }
    for (const chave of chaves) delete this._dados[chave];
    return true;
  }

  /** Remove todas as variaveis do usuario. */
  async del_all(): Promise<void> {
    await Promise.resolve();
    this._dados = {};
  }

  /** @internal Valida o nome de uma chave. */
  private _validarChave(chave: string): void {
    if (typeof chave !== "string" || !chave) {
      throw new TypeError("Parametro chave obrigatorio");
    }
  }

  /** @internal Garante que VarsUser armazene somente strings. */
  private _validarString(
    chave: string,
    conteudo: unknown,
  ): asserts conteudo is string {
    if (typeof conteudo !== "string") {
      throw new TypeError(`A variavel '${chave}' deve ter valor string.`);
    }
  }

  /** @internal Rejeita condicoes CAS contraditorias. */
  private _validarExpectativas(
    esperados: Record<string, string>,
    ausentes: string[],
  ): void {
    if (Object.keys(esperados).some((chave) => ausentes.includes(chave))) {
      throw new TypeError(
        "Uma chave nao pode ter expectativa de valor e de ausencia ao mesmo tempo.",
      );
    }
  }

  /** @internal Compara as condicoes CAS com o estado do mock. */
  private _expectativasConferem(
    esperados: Record<string, string>,
    ausentes: string[],
  ): boolean {
    return Object.entries(esperados).every(([chave, esperado]) =>
      Object.hasOwn(this._dados, chave) && this._dados[chave] === esperado
    ) && ausentes.every((chave) => !Object.hasOwn(this._dados, chave));
  }
}
