import { assert, assertEquals } from "@std/assert";
import {
  FollowUp,
  InfosConta,
  InfosRobo,
  InfosUser,
  MicroappsAdapter,
  PortalAPI,
  RobosAdapter,
  VarsUser,
} from "./index.ts";
import capabilities from "./portalApi.capabilities.json" with { type: "json" };
import {
  ChatWootInterface,
  ControladorInterface,
  LivechatInterface,
  TelegramInterface,
  WhatsappInterface,
  WhatsappNoInterface,
} from "./interfaces.ts";

function publicMethods(value: object): string[] {
  const methods = new Set<string>();
  let prototype = Object.getPrototypeOf(value);
  while (prototype && prototype !== Object.prototype) {
    for (const name of Object.getOwnPropertyNames(prototype)) {
      if (
        name !== "constructor" && !name.startsWith("_") &&
        typeof prototype[name] === "function"
      ) methods.add(name);
    }
    prototype = Object.getPrototypeOf(prototype);
  }
  return [...methods].sort();
}

Deno.test("PortalAPI coincide com a matriz estatica aprovada", () => {
  const portal = new PortalAPI();
  assertEquals(
    Object.keys(portal).sort(),
    Object.keys(capabilities.portal_api).sort(),
  );

  for (const [dominio, metodos] of Object.entries(capabilities.portal_api)) {
    assertEquals(
      publicMethods(portal[dominio as keyof PortalAPI]),
      [...metodos].sort(),
      dominio,
    );
  }
  assertEquals("enviar" in portal.conversas, false);
});

Deno.test("todos os mocks PortalAPI falham de forma exata e deterministica", async () => {
  const portal = new PortalAPI();
  for (const [dominio, metodos] of Object.entries(capabilities.portal_api)) {
    const adapter = portal[dominio as keyof PortalAPI] as unknown as Record<
      string,
      (params?: unknown) => Promise<{
        ok: boolean;
        erro?: { codigo: string };
      }>
    >;
    for (const metodo of metodos) {
      const esperado = metodo === "deletar" &&
          ["robos", "microapps"].includes(dominio)
        ? {
          ok: false,
          erro: {
            codigo: "mock_exclusao_indisponivel",
            mensagem:
              "O MOCK nao possui estado real para calcular impacto ou confirmar exclusoes.",
            recuperavel: false,
          },
        }
        : {
          ok: false,
          erro: {
            codigo: "mock_fixture_indisponivel",
            mensagem: "O MOCK nao possui fixture canonica para esta operacao.",
            recuperavel: false,
          },
        };
      const primeiro = await adapter[metodo]({});
      const segundo = await adapter[metodo]({});
      assertEquals(primeiro, esperado, `${dominio}.${metodo}`);
      assertEquals(segundo, esperado, `${dominio}.${metodo}`);
      if (!primeiro.ok && primeiro.erro) {
        assertEquals("dica" in primeiro.erro, false, `${dominio}.${metodo}`);
      }
    }
  }
});

Deno.test("wrappers contextuais coincidem com a matriz estatica", () => {
  const wrappers: Record<string, object> = {
    InfosUser: new InfosUser(),
    VarsUser: new VarsUser(),
    InfosRobo: new InfosRobo(),
    InfosConta: new InfosConta(),
    FollowUp: new FollowUp(),
    ControladorInterface: new ControladorInterface(),
    WhatsappInterface: new WhatsappInterface(),
    WhatsappNoInterface: new WhatsappNoInterface(),
    TelegramInterface: new TelegramInterface(),
    ChatWootInterface: new ChatWootInterface(),
    LivechatInterface: new LivechatInterface(),
  };
  assertEquals(
    Object.keys(wrappers).sort(),
    Object.keys(capabilities.contextual_wrappers).sort(),
  );
  for (
    const [name, methods] of Object.entries(capabilities.contextual_wrappers)
  ) {
    assertEquals(publicMethods(wrappers[name]), [...methods].sort(), name);
  }
  assertEquals("enviar" in new PortalAPI().conversas, false);
  assertEquals("enviar_mensagem" in new PortalAPI().canais, false);
});

Deno.test("exclusao de robo exige confirmar_acao explicito no mock", async () => {
  const adapter = new RobosAdapter();
  const invalid = await adapter.deletar({
    id_robo: 42,
    confirmar_acao: "true",
  } as never);
  assertEquals(invalid.ok, false);
  if (!invalid.ok) assertEquals(invalid.erro.codigo, "erro_validacao");
  const preview = await adapter.deletar({ id_robo: 42 });
  assertEquals(preview.ok, false);
  if (preview.ok) return;
  assertEquals(preview.erro.codigo, "mock_exclusao_indisponivel");

  const confirmed = await adapter.deletar({
    id_robo: 42,
    confirmar_acao: true,
  });
  assertEquals(confirmed.ok, false);
  if (confirmed.ok) return;
  assertEquals(confirmed.erro.codigo, "mock_exclusao_indisponivel");
});

Deno.test("exclusao de microapp usa o mesmo contrato confirmado", async () => {
  const result = await new MicroappsAdapter().deletar({
    id_microapp: 100001,
    confirmar_acao: true,
  });
  assertEquals(result.ok, false);
  if (result.ok) return;
  assertEquals(result.erro.codigo, "mock_exclusao_indisponivel");
});

Deno.test("teste isolado permanece fail-closed sem fixture canonica", async () => {
  const adapter = new MicroappsAdapter();
  const primeiro = await adapter.testar_isolado({
    validation_id: "12345678-1234-5678-1234-567812345678",
    execucao: {
      interface: "ai_function",
      alvo: "consultar",
      entrada: {},
      capacidades: [],
      fixtures: {},
      timeout_ms: 30_000,
    },
  });
  const segundo = await adapter.testar_isolado({
    validation_id: "12345678-1234-5678-1234-567812345678",
    execucao: {
      interface: "ai_function",
      alvo: "consultar",
      entrada: {},
      capacidades: [],
      fixtures: {},
      timeout_ms: 30_000,
    },
  });

  assertEquals(primeiro, {
    ok: false,
    erro: {
      codigo: "mock_fixture_indisponivel",
      mensagem: "O MOCK nao possui fixture canonica para esta operacao.",
      recuperavel: false,
    },
  });
  assertEquals(segundo, primeiro);
});

Deno.test("mock de validar nao inventa criterios isolados", async () => {
  const resultado = await new MicroappsAdapter().validar({
    validation_id: "12345678-1234-5678-1234-567812345678",
  });

  assertEquals(resultado.ok, false);
  assertEquals("dados" in resultado, false);
  assertEquals("isolated_required" in resultado, false);
  assertEquals("isolated_criteria" in resultado, false);
});

Deno.test("mocks de validar e publicar nao inventam SDK candidata", async () => {
  const adapter = new MicroappsAdapter();
  const resultados = await Promise.all([
    adapter.validar({
      validation_id: "12345678-1234-5678-1234-567812345678",
    }),
    adapter.publicar({
      validation_id: "12345678-1234-5678-1234-567812345678",
      idempotency_key: "publicar-candidata-1",
    }),
  ]);

  for (const resultado of resultados) {
    assertEquals(resultado.ok, false);
    assertEquals("dados" in resultado, false);
    assertEquals("sdk_candidate" in resultado, false);
  }
});

Deno.test("mocks nao simulam sucesso funcional sem fixture canonica", async () => {
  const portal = new PortalAPI();
  const resultados = await Promise.all([
    portal.robos.editar({
      id_robo: 42,
      atualizado_em: "2026-09-03T09:00:00-03:00",
      ativo: false,
    }),
    portal.canais.status({ tipo: "whatsapp_no", id_canal: "canal-1" }),
    portal.conversas.listar(),
    portal.fontes_dados.processar({ id_fonte: 1 }),
    portal.microapps.validar({
      validation_id: "12345678-1234-5678-1234-567812345678",
    }),
    portal.billing.saldo(),
    portal.dashboard.consultar({
      metrica: "conversas_total",
      data_inicio: "2026-09-01T00:00:00-03:00",
      data_fim: "2026-09-02T00:00:00-03:00",
    }),
  ]);

  assert(resultados.every((resultado) => resultado.ok === false));
});
