import { wrapper } from "./decorators.ts";

/** Logger contextual com mensagens encaminhadas pelo runtime. */
@wrapper
export class Logger {
  /** Registra uma mensagem de depuracao. */
  debug(p: { msg: any }): Promise<void> {
    console.log(`DEBUG: ${p.msg}`);
    return Promise.resolve();
  }
  /** Registra uma mensagem informativa. */
  info(p: { msg: any }): Promise<void> {
    console.log(`INFO: ${p.msg}`);
    return Promise.resolve();
  }
  /** Registra um aviso. */
  warning(p: { msg: any }): Promise<void> {
    console.log(`WARN: ${p.msg}`);
    return Promise.resolve();
  }
  /** Registra um erro. */
  error(p: { msg: any }): Promise<void> {
    console.log(`ERROR: ${p.msg}`);
    return Promise.resolve();
  }
}
