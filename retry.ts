import type { MicroApp } from "./base.ts";

/** Configuração do backoff executado na chamada atual. */
export type RetryParams = {
  attempts: number;
  seconds: number;
  factor: number;
};

/** Tipo de método assíncrono aceito pelo decorator de retry. */
export type RetryMethod<This, Args extends unknown[], Result> = (
  this: This,
  ...args: Args
) => Promise<Result>;

/** Tipo do decorator retornado por {@link retry}. */
export type RetryDecorator = <
  This extends MicroApp,
  Args extends unknown[],
  Result,
>(
  target: RetryMethod<This, Args, Result>,
  context: ClassMethodDecoratorContext<
    This,
    RetryMethod<This, Args, Result>
  >,
) => RetryMethod<This, Args, Result>;

const MAX_TIMEOUT_MS = 2_147_483_647;

function validateRetryParams(params: RetryParams): void {
  if (!params || typeof params !== "object") {
    throw new TypeError("Os parametros de @retry devem ser um objeto.");
  }
  if (!Number.isInteger(params.attempts) || params.attempts < 1) {
    throw new RangeError("attempts deve ser um inteiro maior ou igual a 1.");
  }
  if (!Number.isFinite(params.seconds) || params.seconds < 0) {
    throw new RangeError(
      "seconds deve ser um numero finito maior ou igual a 0.",
    );
  }
  if (!Number.isFinite(params.factor) || params.factor <= 0) {
    throw new RangeError("factor deve ser um numero finito maior que 0.");
  }
}

async function logRetry(
  app: MicroApp,
  message: string,
): Promise<void> {
  try {
    await app.logger.debug({
      msg: { "decorator de retry": message },
    });
  } catch {
    // Falhas de observabilidade nao podem substituir o resultado do metodo.
  }
}

/**
 * Repete um metodo na execucao atual usando backoff exponencial.
 *
 * `attempts` inclui a primeira chamada. O atraso antes de cada nova tentativa e
 * `seconds * factor ** (tentativa - 1)`. O decorator nao persiste estado nem
 * transfere tentativas para o Scheduler.
 */
export function retry(p: RetryParams): RetryDecorator {
  validateRetryParams(p);

  return function <
    This extends MicroApp,
    Args extends unknown[],
    Result,
  >(
    target: RetryMethod<This, Args, Result>,
    _context: ClassMethodDecoratorContext<
      This,
      RetryMethod<This, Args, Result>
    >,
  ): RetryMethod<This, Args, Result> {
    return async function (this: This, ...args: Args) {
      for (let attempt = 1;; attempt++) {
        await logRetry(
          this,
          `executando tentativa ${attempt}/${p.attempts}`,
        );

        try {
          return await target.apply(this, args);
        } catch (error) {
          await logRetry(
            this,
            `tentativa ${attempt}/${p.attempts} falhou`,
          );

          if (attempt === p.attempts) throw error;

          const delay = 1000 * p.seconds * p.factor ** (attempt - 1);
          if (!Number.isFinite(delay) || delay < 0 || delay > MAX_TIMEOUT_MS) {
            throw new RangeError(
              `O atraso calculado para a tentativa ${
                attempt + 1
              } deve ser finito e suportado pelo timer.`,
            );
          }
          await new Promise((resolve) => setTimeout(resolve, delay));
        }
      }
    };
  };
}
