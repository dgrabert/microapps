import {
  MicroApp,
  type MicroAppDocumentation,
} from "jsr:@virti/microapp-sdk@0.40.0";

/**
 * Fixture inválida: a extração de schema deve rejeitar `timeout`, pois o
 * construtor declara somente `endpoint`.
 */
export default class DocumentacaoInvalida extends MicroApp {
  static override readonly __documentation__ = {
    description: "Exemplo de documentação inválida.",
    constructorParams: {
      endpoint: "URL HTTPS consultada.",
      timeout: "Esta chave desconhecida provoca erro de schema.",
    },
  } satisfies MicroAppDocumentation;

  constructor(public endpoint = "") {
    super();
  }
}
