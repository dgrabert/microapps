import assert from "node:assert/strict";
import { MicroApp } from "./base.ts";
import { retry } from "./retry.ts";

async function withFakeTimeouts(
  run: (delays: number[]) => Promise<void>,
): Promise<void> {
  const originalSetTimeout = globalThis.setTimeout;
  const delays: number[] = [];

  globalThis.setTimeout = ((
    callback: (...args: unknown[]) => void,
    delay = 0,
    ...args: unknown[]
  ) => {
    delays.push(delay);
    callback(...args);
    return 1;
  }) as typeof globalThis.setTimeout;

  try {
    await run(delays);
  } finally {
    globalThis.setTimeout = originalSetTimeout;
  }
}

Deno.test("@retry retorna na primeira tentativa bem-sucedida", async () => {
  class App extends MicroApp {
    count = 0;

    @retry({ attempts: 3, seconds: 1, factor: 2 })
    async func(params: { id: number }) {
      await Promise.resolve();
      this.count++;
      return `ok-${params.id}`;
    }
  }

  const app = new App();
  assert.equal(await app.func({ id: 7 }), "ok-7");
  assert.equal(app.count, 1);
});

Deno.test("@retry aplica seconds e factor entre tentativas locais", async () => {
  await withFakeTimeouts(async (delays) => {
    class App extends MicroApp {
      count = 0;

      @retry({ attempts: 4, seconds: 0.25, factor: 2 })
      async func() {
        await Promise.resolve();
        this.count++;
        if (this.count < 4) throw new Error("falha temporaria");
        return "ok";
      }
    }

    const app = new App();
    assert.equal(await app.func(), "ok");
    assert.equal(app.count, 4);
    assert.deepEqual(delays, [250, 500, 1000]);
  });
});

Deno.test("@retry nao persiste nem agenda tentativas acima de 120 segundos", async () => {
  await withFakeTimeouts(async (delays) => {
    class App extends MicroApp {
      count = 0;

      @retry({ attempts: 2, seconds: 121, factor: 1 })
      async func() {
        await Promise.resolve();
        this.count++;
        if (this.count === 1) throw new Error("falha temporaria");
        return "ok";
      }
    }

    const app = new App();
    Object.defineProperty(app, "infosUser", {
      get() {
        throw new Error("InfosUser nao deve ser acessado");
      },
    });
    Object.defineProperty(app, "metodosagendados", {
      get() {
        throw new Error("Scheduler nao deve ser acessado");
      },
    });

    assert.equal(await app.func(), "ok");
    assert.equal(app.count, 2);
    assert.deepEqual(delays, [121_000]);
  });
});

Deno.test("@retry relanca o erro original com a mesma causa", async () => {
  await withFakeTimeouts(async (delays) => {
    const causa = new Error("causa original");
    const erroOriginal = new Error("falha original", { cause: causa });

    class App extends MicroApp {
      count = 0;

      @retry({ attempts: 3, seconds: 1, factor: 1 })
      async func() {
        await Promise.resolve();
        this.count++;
        throw erroOriginal;
      }
    }

    const app = new App();
    await assert.rejects(app.func(), (erro) => {
      assert.equal(erro, erroOriginal);
      assert.equal(erro.cause, causa);
      return true;
    });
    assert.equal(app.count, 3);
    assert.deepEqual(delays, [1000, 1000]);
  });
});

Deno.test("@retry valida os parametros", () => {
  const invalidos = [
    { attempts: 0, seconds: 1, factor: 1 },
    { attempts: 1.5, seconds: 1, factor: 1 },
    { attempts: 1, seconds: -1, factor: 1 },
    { attempts: 1, seconds: Number.NaN, factor: 1 },
    { attempts: 1, seconds: 1, factor: 0 },
    { attempts: 1, seconds: 1, factor: Number.POSITIVE_INFINITY },
  ];

  for (const params of invalidos) {
    assert.throws(() => retry(params), RangeError);
  }
  assert.throws(
    () => retry(null as unknown as Parameters<typeof retry>[0]),
    TypeError,
  );
});

Deno.test("@retry rejeita cada delay fora do intervalo suportado", async () => {
  await withFakeTimeouts(async (delays) => {
    class DelayExcessivo extends MicroApp {
      @retry({ attempts: 2, seconds: 2_147_483.648, factor: 1 })
      async func() {
        await Promise.resolve();
        throw new Error("falha temporaria");
      }
    }

    await assert.rejects(
      new DelayExcessivo().func(),
      RangeError,
      "deve ser finito e suportado pelo timer",
    );
    assert.deepEqual(delays, []);
  });

  await withFakeTimeouts(async (delays) => {
    class DelayNaoFinito extends MicroApp {
      @retry({ attempts: 3, seconds: 1, factor: Number.MAX_VALUE })
      async func() {
        await Promise.resolve();
        throw new Error("falha temporaria");
      }
    }

    await assert.rejects(
      new DelayNaoFinito().func(),
      RangeError,
      "deve ser finito e suportado pelo timer",
    );
    assert.deepEqual(delays, [1000]);
  });
});
