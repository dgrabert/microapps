import { wrapper, wrapperMethod } from "./decorators.ts";

/** Parametros para gravar uma chave, opcionalmente com uma condicao CAS. */
export type StateSetParams<T> = {
  chave: string;
  conteudo: T;
  expected_conteudo?: T;
  expected_ausente?: boolean;
};

/** Parametros para atualizar varias chaves atomicamente. */
export type StateUpdateParams<T> = {
  update_dict: Record<string, T>;
  expected_conteudos?: Record<string, T>;
  expected_ausentes?: string[];
};

/** Parametros para remover uma ou varias chaves com condicoes opcionais. */
export type StateDeleteParams<T> =
  | {
    chave: string;
    expected_conteudo?: T;
    expected_ausente?: boolean;
  }
  | {
    chave: string[];
    expected_conteudo?: Record<string, T>;
    expected_ausente?: boolean | string[];
  };

function clone<T>(value: T): T {
  return structuredClone(value);
}

function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${
    Object.keys(record).sort().map((key) =>
      `${JSON.stringify(key)}:${canonical(record[key])}`
    ).join(",")
  }}`;
}

/** Base compartilhada pelos stores estruturados contextuais. */
@wrapper
class StateStore<T> {
  /** @internal Dados mantidos pelo mock local. */
  _dados: Record<string, T> = {};

  /** @internal Valida ou transforma um valor antes da gravação no mock. */
  protected _validarConteudo(_chave: string, conteudo: T): T {
    return conteudo;
  }

  /** @internal Valida condições CAS específicas do store. */
  protected _validarCas(
    _updates: Record<string, T>,
    _esperados: Record<string, T>,
  ): void {}

  /** Retorna o valor de uma chave ou `null` quando ela não existe. */
  async get(p: { chave: string }): Promise<T | null> {
    await Promise.resolve();
    this._validarChave(p.chave);
    return Object.hasOwn(this._dados, p.chave)
      ? clone(this._dados[p.chave])
      : null;
  }

  /** Retorna uma cópia de todas as chaves e valores. */
  async get_all(): Promise<Record<string, T>> {
    await Promise.resolve();
    return clone(this._dados);
  }

  /** Retorna as chaves existentes. */
  async get_all_keys(): Promise<string[]> {
    await Promise.resolve();
    return Object.keys(this._dados);
  }

  /** Grava uma chave, opcionalmente condicionada ao estado atual. */
  async set(p: StateSetParams<T>): Promise<boolean> {
    await Promise.resolve();
    this._validarChave(p.chave);
    this._validarExpectativas(
      Object.hasOwn(p, "expected_conteudo")
        ? { [p.chave]: p.expected_conteudo as T }
        : {},
      p.expected_ausente ? [p.chave] : [],
    );
    if (Object.hasOwn(p, "expected_conteudo") || p.expected_ausente) {
      this._validarCas(
        { [p.chave]: p.conteudo },
        Object.hasOwn(p, "expected_conteudo")
          ? { [p.chave]: p.expected_conteudo as T }
          : {},
      );
    }
    if (
      Object.hasOwn(p, "expected_conteudo") &&
      (!Object.hasOwn(this._dados, p.chave) ||
        canonical(this._dados[p.chave]) !== canonical(p.expected_conteudo))
    ) return false;
    if (p.expected_ausente && Object.hasOwn(this._dados, p.chave)) {
      return false;
    }
    this._dados[p.chave] = clone(this._validarConteudo(p.chave, p.conteudo));
    return true;
  }

  /** Atualiza várias chaves atomicamente. */
  async update(p: StateUpdateParams<T>): Promise<boolean> {
    await Promise.resolve();
    const valores = Object.fromEntries(
      Object.entries(p.update_dict).map(([chave, conteudo]) => {
        this._validarChave(chave);
        return [chave, clone(this._validarConteudo(chave, conteudo))];
      }),
    );
    const esperados = p.expected_conteudos ?? {};
    const ausentes = p.expected_ausentes ?? [];
    this._validarExpectativas(esperados, ausentes);
    if (Object.hasOwn(p, "expected_conteudos") || ausentes.length > 0) {
      this._validarCas(valores, esperados);
    }
    if (!this._expectativasConferem(esperados, ausentes)) {
      return false;
    }
    Object.assign(this._dados, valores);
    return true;
  }

  /** Remove uma ou várias chaves com condições opcionais. */
  async delete(p: StateDeleteParams<T>): Promise<boolean> {
    await Promise.resolve();
    const chaves = Array.isArray(p.chave) ? p.chave : [p.chave];
    chaves.forEach((chave) => this._validarChave(chave));
    let esperados: Record<string, T> = {};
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
        esperados = p.expected_conteudo as Record<string, T>;
      } else {
        esperados = { [p.chave]: p.expected_conteudo as T };
      }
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

  /** Remove todas as chaves. */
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

  /** @internal Rejeita condições CAS contraditórias. */
  private _validarExpectativas(
    esperados: Record<string, T>,
    ausentes: string[],
  ): void {
    const sobrepostas = Object.keys(esperados).filter((chave) =>
      ausentes.includes(chave)
    );
    if (sobrepostas.length > 0) {
      throw new TypeError(
        "Uma chave nao pode ter expectativa de valor e de ausencia ao mesmo tempo.",
      );
    }
  }

  /** @internal Compara as condições CAS ao estado do mock. */
  private _expectativasConferem(
    esperados: Record<string, T>,
    ausentes: string[],
  ): boolean {
    return Object.entries(esperados).every(([chave, esperado]) =>
      Object.hasOwn(this._dados, chave) &&
      canonical(this._dados[chave]) === canonical(esperado)
    ) && ausentes.every((chave) => !Object.hasOwn(this._dados, chave));
  }
}

/** @internal Tipo base compartilhado pelos stores contextuais. */
export type { StateStore };

const INFOS_USER_DEFAULTS = {
  InfosColetadas: 0,
  Nome: "",
  FollowUps: 0,
};

/** Estado estruturado persistente do usuario atual. */
export class InfosUser extends StateStore<any> {
  /** @internal Dados mantidos pelo mock local. */
  override _dados: Record<string, any> = clone(INFOS_USER_DEFAULTS);

  /** Remove chaves nao obrigatorias, respeitando as condicoes informadas. */
  @wrapperMethod
  override async delete(p: StateDeleteParams<any>): Promise<boolean> {
    const chaves = Array.isArray(p.chave) ? p.chave : [p.chave];
    const obrigatoria = chaves.find((chave) =>
      Object.hasOwn(INFOS_USER_DEFAULTS, chave)
    );
    if (obrigatoria) {
      throw new TypeError(
        `O campo '${obrigatoria}' é obrigatório e não pode ser deletado.`,
      );
    }
    return await super.delete(p);
  }

  /** Restaura o estado do usuario aos campos obrigatorios iniciais. */
  @wrapperMethod
  override async del_all(): Promise<void> {
    await Promise.resolve();
    this._dados = clone(INFOS_USER_DEFAULTS);
  }

  /** @internal Valida as condicoes aplicadas aos campos obrigatorios. */
  protected override _validarCas(
    updates: Record<string, any>,
    esperados: Record<string, any>,
  ): void {
    const invalidas = Object.keys(INFOS_USER_DEFAULTS).filter((chave) =>
      (Object.hasOwn(updates, chave) && updates[chave] === null) ||
      (Object.hasOwn(esperados, chave) && esperados[chave] === null)
    );
    if (invalidas.length > 0) {
      throw new TypeError(
        `Campos obrigatorios nao aceitam null em CAS: ${
          invalidas.sort().join(", ")
        }`,
      );
    }
  }
}

/** Estado estruturado persistente do robo atual. */
export class InfosRobo extends StateStore<any> {}

/** Estado estruturado persistente da conta atual. */
export class InfosConta extends StateStore<any> {}
