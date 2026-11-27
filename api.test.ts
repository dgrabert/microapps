import { assertEquals, assertThrows } from "@std/assert";
import { api, ApiResponse, MicroApp } from "./index.ts";
import type {
  ApiAuth,
  ApiMethod,
  ApiRequest,
  ApiRequestInit,
} from "./index.ts";

Deno.test("api decorator registers metadata and wraps request", async () => {
  MicroApp.__pipeline__.api = {};

  class TestApp extends MicroApp {
    @api({ path: "/dash/*", methods: ["GET"], auth: "public" })
    dash(req: ApiRequest) {
      return ApiResponse.json({
        key: req.headers.get("x-key"),
        q: req.query.get("q"),
      });
    }
  }

  const entry = MicroApp.__pipeline__.api.dash as {
    path: string;
    methods: ApiMethod[];
    auth?: ApiAuth;
    fn: (app: TestApp, request: ApiRequestInit) => Promise<ApiResponse>;
  };
  assertEquals(entry.path, "/dash/*");
  assertEquals(entry.methods, ["GET"]);
  assertEquals(entry.auth, undefined);

  const result = await entry.fn(new TestApp(), {
    requestId: "req_1",
    method: "GET",
    path: "/dash/a",
    headers: { "X-Key": "abc" },
    query: { q: "teste" },
    idRobo: 1,
    idMicroapp: 2,
    idUsuario: null,
  });

  assertEquals(result.__virti_api_response, true);
  assertEquals(result.type, "response");
  assertEquals(result.body, { key: "abc", q: "teste" });
});

Deno.test("api aceita auth publica explicita e rejeita valor desconhecido", () => {
  const authValues = ["public"] satisfies ApiAuth[];
  assertEquals(authValues, ["public"]);

  MicroApp.__pipeline__.api = {};

  class _PublicApp extends MicroApp {
    @api({ path: "/publica", methods: ["GET"], auth: "public" })
    publica(_req: ApiRequest) {
      return ApiResponse.empty();
    }

    @api({ path: "/compativel", methods: ["POST"] })
    compativel(_req: ApiRequest) {
      return ApiResponse.empty();
    }
  }

  const publica = MicroApp.__pipeline__.api.publica as { auth?: ApiAuth };
  const compativel = MicroApp.__pipeline__.api.compativel as { auth?: ApiAuth };
  assertEquals(publica.auth, undefined);
  assertEquals(compativel.auth, undefined);
  const registryBefore = Object.keys(MicroApp.__pipeline__.api).sort();
  assertThrows(
    () =>
      api({
        path: "/invalida",
        methods: ["GET"],
        auth: "portal" as ApiAuth,
      }),
    TypeError,
    "Auth de API invalida",
  );
  assertEquals(Object.keys(MicroApp.__pipeline__.api).sort(), registryBefore);
});

Deno.test("api rejeita lista de metodos ausente ou vazia", () => {
  assertThrows(
    () => api({ path: "/sem-metodos" } as never),
    TypeError,
    "lista não vazia",
  );
  assertThrows(
    () => api({ path: "/sem-metodos", methods: [] }),
    TypeError,
    "lista não vazia",
  );
});

Deno.test("api aceita somente paths locais estritos", () => {
  const validPaths = ["/", "/*", "/dash", "/dash/*"];
  for (const path of validPaths) {
    api({ path, methods: ["GET"] });
  }

  const invalidPaths = [
    "",
    "dash",
    "//example.test/path",
    "/https://example.test/path",
    "/dash?q=1",
    "/dash#secao",
  ];
  for (const path of invalidPaths) {
    assertThrows(
      () => api({ path, methods: ["GET"] }),
      TypeError,
      "rota local",
    );
  }
});

Deno.test("ApiResponse.asUser serializes control signal", () => {
  const result = ApiResponse.asUser("chatwoot_123");
  assertEquals(JSON.parse(JSON.stringify(result)), {
    __virti_api_response: true,
    type: "as_user",
    status: 204,
    headers: {},
    bodyType: "empty",
    body: null,
    idUsuario: "chatwoot_123",
  });
});
