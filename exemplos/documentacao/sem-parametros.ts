import {
  MicroApp,
  type MicroAppDocumentation,
} from "jsr:@virti/microapp-sdk@0.40.0";

/** Microapp sem configuração de construtor. */
export default class StatusServico extends MicroApp {
  static override readonly __documentation__ = {
    description: "Informa se o serviço está disponível.",
    constructorParams: {},
  } satisfies MicroAppDocumentation;

  constructor() {
    super();
  }
}
