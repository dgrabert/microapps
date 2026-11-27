import {
  assertEquals,
  assertInstanceOf,
  assertNotEquals,
  assertRejects,
} from "@std/assert";
import {
  BridgeError,
  isBridgeError,
  MicroApp,
  type MicroAppDocumentation,
  wrapperMethod,
} from "./index.ts";
import { GPT } from "./llm.ts";
import type { ResultadoLLM } from "./llm.ts";

const pendingCall = { reject: () => undefined, resolve: () => undefined };

Deno.test("geradores de duas copias evitam colisao no holder compartilhado", () => {
  const calls: Array<typeof pendingCall & { context_id: number }> = [];
  const holderA = { calls };
  const holderB = { calls };
  const candidatesA = [9_007_000_000_000_001];
  const candidatesB = [9_007_000_000_000_001, 9_007_000_000_000_002];

  const idA = MicroApp.__next_call_id__(
    holderA.calls,
    () => candidatesA.shift()!,
  );
  holderA.calls.push({ context_id: idA, ...pendingCall });
  const idB = MicroApp.__next_call_id__(
    holderB.calls,
    () => candidatesB.shift()!,
  );
  holderB.calls.push({ context_id: idB, ...pendingCall });

  assertNotEquals(idA, idB);
  assertEquals(calls.length, 2);

  calls.splice(0, calls.length);
  MicroApp.__release_call_id__(idA);
  MicroApp.__release_call_id__(idB);
  assertEquals(calls.length, 0);
});

Deno.test("bridge correlaciona chamadas e remove resultados da memoria", async () => {
  const originalMock = Deno.env.get("MOCK");
  const originalCall = MicroApp.__bridge__.call;
  const originalCalls = MicroApp.__calls__;
  const sent: Array<{ context_id: number; params: unknown }> = [];

  try {
    Deno.env.delete("MOCK");
    MicroApp.__calls__ = [];
    MicroApp.__bridge__.call = (params: object) => {
      sent.push(params as { context_id: number; params: unknown });
    };

    const wrapped = wrapperMethod(
      () => undefined,
      { name: "consultar" } as unknown as ClassMethodDecoratorContext,
    );
    const instance = { __meta__: { name: "Teste" } };
    const first = wrapped.call(instance, { ordem: 1 });
    const second = wrapped.call(instance, { ordem: 2 });

    assertEquals(sent.length, 2);
    assertNotEquals(sent[0].context_id, sent[1].context_id);
    assertEquals(Number.isSafeInteger(sent[0].context_id), true);
    assertEquals(sent[0].context_id > 1_000_000, true);
    assertEquals(MicroApp.__calls__.length, 2);

    MicroApp.__bridge__.receive({
      context_id: sent[1].context_id,
      type: "execution_result",
      error_message: "",
      value: "segundo",
    });
    assertEquals(await second, "segundo");
    assertEquals(MicroApp.__calls__.map((call) => call.context_id), [
      sent[0].context_id,
    ]);

    MicroApp.__bridge__.receive({
      context_id: sent[0].context_id,
      type: "execution_result",
      error_message: "falha",
      category: "validation_error",
      microapp_name: "TesteBridge",
      function_name: "consultar",
      value: null,
    });

    let rejection: unknown;
    try {
      await first;
    } catch (err) {
      rejection = err;
    }
    assertInstanceOf(rejection, BridgeError);
    assertEquals(isBridgeError(rejection), true);
    assertEquals(rejection.message, "falha");
    assertEquals(rejection.category, "validation_error");
    assertEquals("metadata" in rejection, false);
    assertEquals(MicroApp.__calls__.length, 0);

    MicroApp.__bridge__.call = () => {
      throw new Error("bridge indisponivel");
    };
    const failed = wrapped.call(instance, {});
    assertEquals(MicroApp.__calls__.length, 0);
    await assertRejects(() => failed, Error, "bridge indisponivel");
  } finally {
    if (originalMock === undefined) Deno.env.delete("MOCK");
    else Deno.env.set("MOCK", originalMock);
    MicroApp.__bridge__.call = originalCall;
    MicroApp.__calls__ = originalCalls;
  }
});

Deno.test("bridge aceita error_category legado", () => {
  const originalCalls = MicroApp.__calls__;
  try {
    let rejection: unknown;
    MicroApp.__calls__ = [{
      context_id: 123,
      resolve: () => undefined,
      reject: (reason) => rejection = reason,
    }];

    MicroApp.__bridge__.receive({
      context_id: 123,
      type: "execution_result",
      error_message: "erro legado",
      error_category: "legacy_error",
      value: null,
    });

    assertInstanceOf(rejection, BridgeError);
    assertEquals(rejection.message, "erro legado");
    assertEquals(rejection.category, "legacy_error");
  } finally {
    MicroApp.__calls__ = originalCalls;
  }
});

Deno.test("BridgeError e reconhecido estruturalmente", () => {
  assertEquals(
    isBridgeError({
      name: "BridgeError",
      message: "Falha sanitizada.",
      category: "validation_error",
    }),
    true,
  );
  assertEquals(isBridgeError(new Error("erro")), false);
  assertEquals(isBridgeError({ name: "BridgeError" }), false);
  assertEquals(
    isBridgeError({ name: "BridgeError", category: "validation_error" }),
    false,
  );
  assertEquals(
    isBridgeError({ name: "BridgeError", message: 123, category: "erro" }),
    false,
  );
  assertEquals(
    isBridgeError({ name: 123, message: "erro", category: "erro" }),
    false,
  );
});

Deno.test("documentacao de MicroApp e opcional e nao possui default", () => {
  class DocumentedMicroApp extends MicroApp {
    static override readonly __documentation__ = {
      description: "Processa dados configurados pelo usuario.",
      constructorParams: {
        limite: "Quantidade maxima de itens por processamento.",
      },
    } satisfies MicroAppDocumentation;
  }

  assertEquals(Object.hasOwn(MicroApp, "__documentation__"), false);
  assertEquals(
    DocumentedMicroApp.__documentation__.constructorParams.limite,
    "Quantidade maxima de itens por processamento.",
  );
});

const invalidDocumentation = {
  // @ts-expect-error descricoes da metadata devem ser strings.
  description: 1,
  constructorParams: {},
} satisfies MicroAppDocumentation;
void invalidDocumentation;

const invalidParameterDocumentation = {
  description: "Descricao valida.",
  constructorParams: {
    // @ts-expect-error descricoes de parametros devem ser strings.
    limite: 10,
  },
} satisfies MicroAppDocumentation;
void invalidParameterDocumentation;

Deno.test("GPT valida entradas antes de usar a fixture", async () => {
  const gpt = new GPT();
  gpt.resposta_mock = ["fixture", "stop", []];

  await assertRejects(
    () => gpt.run({ mensagens: [] }),
    TypeError,
    "mensagens não pode estar vazio",
  );
  await assertRejects(
    () =>
      gpt.run({
        mensagens: [{ role: "user", content: "Olá" }],
        tools: [{ type: "function", function: { name: "consultar" } }],
        response_format: { type: "json_object" },
      }),
    TypeError,
    "não devem estar preenchidos simultaneamente",
  );
});

Deno.test("GPT aceita multimodal e clona fixture com tool calls", async () => {
  const gpt = new GPT();
  const fixture: ResultadoLLM = [
    null,
    "tool_calls",
    [{
      id: "call_1",
      type: "function",
      function: { name: "consultar", arguments: '{"id":1}' },
    }],
  ];
  gpt.resposta_mock = fixture;

  const params = {
    mensagens: [{
      role: "developer" as const,
      content: [
        { type: "text" as const, text: "Analise a imagem." },
        {
          type: "image_url" as const,
          image_url: {
            url: "data:image/png;base64,AAAA",
            detail: "low" as const,
          },
        },
      ],
    }],
  };
  const first = await gpt.run(params);
  (first[2][0].function as { arguments: string }).arguments = "alterado";
  const second = await gpt.run(params);

  assertEquals(second, fixture);
});

Deno.test("GPT serializa conteúdo multimodal de forma determinística", async () => {
  const gpt = new GPT();
  const content = [
    { type: "text" as const, text: "Analise a imagem." },
    {
      type: "image_url" as const,
      image_url: { url: "data:image/png;base64,AAAA" },
    },
  ];

  assertEquals(
    await gpt.run({ mensagens: [{ role: "developer", content }] }),
    [`mock(mock): ${JSON.stringify(content)}`, "stop", []],
  );
});

Deno.test("GPT rejeita tool calls nulas no mock", async () => {
  const gpt = new GPT();
  (gpt as unknown as { resposta_mock: unknown }).resposta_mock = [
    "resposta",
    "stop",
    null,
  ];

  await assertRejects(
    () => gpt.run({ mensagens: [{ role: "user", content: "Olá" }] }),
    TypeError,
    "ResultadoLLM válido",
  );
});

Deno.test("GPT rejeita fixture mock inválida", async () => {
  const gpt = new GPT();
  (gpt as unknown as { resposta_mock: unknown }).resposta_mock = [
    "resposta",
    "stop",
    [{ type: "function" }],
  ];

  await assertRejects(
    () => gpt.run({ mensagens: [{ role: "user", content: "Olá" }] }),
    TypeError,
    "ResultadoLLM válido",
  );
});
