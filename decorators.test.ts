import {
  assert,
  assertEquals,
  assertFalse,
  assertMatch,
  assertStringIncludes,
  assertThrows,
} from "@std/assert";
import {
  aiFunction,
  api,
  exposed,
  MicroApp,
  moderator,
  postprocessing,
  preprocessing,
} from "./index.ts";
import type { AiFunctionSettings, ApiRequest } from "./index.ts";

Deno.test("aiFunction registra no log o mesmo error_id retornado", async () => {
  MicroApp.__pipeline__.ai_function = {};

  class TestApp extends MicroApp {
    @aiFunction(() => ({
      __description__: "Falha para teste.",
      __when_to_call__: "Durante o teste.",
    }))
    falhar(): never {
      throw new Error("detalhe interno");
    }
  }

  const logs: string[] = [];
  const originalLog = console.log;
  console.log = (...args: unknown[]) => logs.push(args.join(" "));

  const entry = MicroApp.__pipeline__.ai_function.falhar as {
    fn: (app: TestApp, params: object) => Promise<string>;
  };
  let result: string;
  try {
    result = await entry.fn(new TestApp(), {});
  } finally {
    console.log = originalLog;
  }

  const match = result.match(/Código de erro ([0-9a-f-]+)$/i);
  assert(match);
  assertMatch(
    match[1],
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  );
  assertEquals(logs.length, 1);
  assertStringIncludes(logs[0], `error_id=${match[1]}`);
  assertStringIncludes(logs[0], "detalhe interno");
  assertFalse(result.includes("detalhe interno"));
  assertFalse(result.includes(" at "));

  assertThrows(() => new TestApp().falhar(), Error, "detalhe interno");
});

Deno.test("aiFunction preserva formatos dunder e legado", async () => {
  MicroApp.__pipeline__.ai_function = {};

  const dunder = {
    __description__: "Consulta dados.",
    __when_to_call__: "Quando uma consulta for necessária.",
    __auto_moderate__: false,
  } satisfies AiFunctionSettings;
  const legacy = {
    description: "Consulta dados legados.",
    whenToCall: "Quando uma consulta legada for necessária.",
    auto_moderate: false,
  } satisfies AiFunctionSettings;

  class TestApp extends MicroApp {
    @aiFunction(() => dunder)
    atual() {
      return "atual";
    }

    @aiFunction(() => legacy)
    legado() {
      return "legado";
    }
  }

  const atual = MicroApp.__pipeline__.ai_function.atual as {
    setup: (app: TestApp) => AiFunctionSettings | Promise<AiFunctionSettings>;
  };
  const legado = MicroApp.__pipeline__.ai_function.legado as {
    setup: (app: TestApp) => AiFunctionSettings | Promise<AiFunctionSettings>;
  };
  const app = new TestApp();
  assertEquals(await atual.setup(app), dunder);
  assertEquals(await legado.setup(app), legacy);
});

Deno.test("decorators preservam registros de entrypoints independentes", () => {
  MicroApp.__pipeline__.ai_function = {};
  MicroApp.__pipeline__.api = {};
  MicroApp.__pipeline__.exposed = {};

  class _TestApp extends MicroApp {
    @aiFunction(() => ({
      __description__: "Executa como tool.",
      __when_to_call__: "Durante o teste.",
    }))
    ferramenta() {
      return "tool";
    }

    @api({ path: "/http", methods: ["GET"] })
    http(_request: ApiRequest) {
      return "http";
    }

    @exposed()
    externo() {
      return "externo";
    }
  }

  assertEquals(Object.keys(MicroApp.__pipeline__.ai_function), ["ferramenta"]);
  assertEquals(Object.keys(MicroApp.__pipeline__.api), ["http"]);
  assertEquals(Object.keys(MicroApp.__pipeline__.exposed), ["externo"]);
});

Deno.test("pipeline preserva controle explicito e mensagem estruturada", async () => {
  MicroApp.__pipeline__.preprocessing = {};
  MicroApp.__pipeline__.postprocessing = {};

  class TestApp extends MicroApp {
    @preprocessing({ tier: 1 })
    continuar() {
      return [false, "contexto adicionado"] as const;
    }

    @postprocessing({ tier: 2 })
    interromper() {
      return [
        true,
        {
          origem: "robo" as const,
          conteudo: { texto: "complemento" },
        },
      ] as const;
    }
  }

  const app = new TestApp();
  const pre = MicroApp.__pipeline__.preprocessing.continuar as {
    fn: (app: TestApp) => Promise<unknown>;
  };
  const post = MicroApp.__pipeline__.postprocessing.interromper as {
    fn: (app: TestApp) => Promise<unknown>;
  };
  assertEquals(await pre.fn(app), [false, "contexto adicionado"]);
  assertEquals(await post.fn(app), [
    true,
    { origem: "robo", conteudo: { texto: "complemento" } },
  ]);
});

Deno.test("retorno invalido de pipeline falha fechado", async () => {
  MicroApp.__pipeline__.preprocessing = {};

  class TestApp extends MicroApp {
    @preprocessing({ tier: 1 })
    invalido(): any {
      return { ok: true };
    }
  }

  const entry = MicroApp.__pipeline__.preprocessing.invalido as {
    fn: (app: TestApp) => Promise<unknown>;
  };
  assertEquals(await entry.fn(new TestApp()), [
    true,
    "Não foi possível concluir esta etapa por um retorno inválido do Microapp.",
  ]);
});

Deno.test("moderator reprova retorno invalido", async () => {
  MicroApp.__pipeline__.moderator = {};

  class TestApp extends MicroApp {
    @moderator()
    invalido(_params: any): any {
      return { aprovado: true };
    }
  }

  const entry = MicroApp.__pipeline__.moderator.invalido as {
    fn: (app: TestApp, params: object) => Promise<unknown>;
  };
  assertEquals(await entry.fn(new TestApp(), { model_responses: [] }), false);
});

Deno.test("aiFunction preserva tupla e sanitiza retorno invalido", async () => {
  MicroApp.__pipeline__.ai_function = {};

  class TestApp extends MicroApp {
    @aiFunction(() => ({
      __description__: "Executa o teste.",
      __when_to_call__: "Durante o teste.",
    }))
    controlado() {
      return [false, ["primeira", "segunda"]] as const;
    }

    @aiFunction(() => ({
      __description__: "Executa o teste inválido.",
      __when_to_call__: "Durante o teste.",
    }))
    invalido(): any {
      return { ok: true };
    }
  }

  const app = new TestApp();
  const controlado = MicroApp.__pipeline__.ai_function.controlado as {
    fn: (app: TestApp, params: object) => Promise<unknown>;
  };
  const invalido = MicroApp.__pipeline__.ai_function.invalido as {
    fn: (app: TestApp, params: object) => Promise<unknown>;
  };
  assertEquals(await controlado.fn(app, {}), [
    false,
    ["primeira", "segunda"],
  ]);
  const result = await invalido.fn(app, {});
  assert(typeof result === "string");
  assertStringIncludes(result, "Código de erro");
  assertFalse(result.includes("aiFunction deve retornar"));
});
