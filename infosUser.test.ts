import { assertEquals, assertRejects } from "@std/assert";
import { MicroApp } from "./base.ts";
import { InfosConta, InfosRobo, InfosUser } from "./infosUser.ts";
import { VarsUser } from "./varsUser.ts";

Deno.test("MicroApp expõe InfosConta", async () => {
  const app = new MicroApp();

  assertEquals(app.infosConta instanceof InfosConta, true);
  await app.infosConta.set({ chave: "key", conteudo: { value: 1 } });
  assertEquals(await app.infosConta.get({ chave: "key" }), { value: 1 });
  assertEquals(await app.infosConta.delete({ chave: "key" }), true);
  assertEquals(await app.infosConta.get({ chave: "key" }), null);
});

Deno.test("wrappers de estado preservam null e aplicam CAS atomico", async () => {
  for (const state of [new InfosUser(), new InfosRobo(), new InfosConta()]) {
    assertEquals(await state.get({ chave: "ausente" }), null);
    assertEquals(
      await state.set({
        chave: "nula",
        conteudo: null,
        expected_ausente: true,
      }),
      true,
    );
    assertEquals(await state.get({ chave: "nula" }), null);
    assertEquals(
      await state.get_all_keys(),
      state instanceof InfosUser
        ? ["InfosColetadas", "Nome", "FollowUps", "nula"]
        : ["nula"],
    );
    assertEquals(
      await state.set({ chave: "nula", conteudo: 2, expected_conteudo: 1 }),
      false,
    );
    assertEquals(
      await state.update({
        update_dict: { nula: 2, nova: { versao: 1 } },
        expected_conteudos: { nula: null },
        expected_ausentes: ["nova"],
      }),
      true,
    );
    const esperadoAposUpdate = { nula: 2, nova: { versao: 1 } } as Record<
      string,
      unknown
    >;
    if (state instanceof InfosUser) {
      Object.assign(esperadoAposUpdate, {
        InfosColetadas: 0,
        Nome: "",
        FollowUps: 0,
      });
    }
    assertEquals(await state.get_all(), esperadoAposUpdate);
    assertEquals(
      await state.delete({
        chave: ["nula", "nova"],
        expected_conteudo: { nula: 2, nova: { versao: 1 } },
      }),
      true,
    );
    await state.set({ chave: "a", conteudo: 1 });
    await state.set({ chave: "b", conteudo: null });
    assertEquals(
      await state.delete({
        chave: ["a", "b"],
        expected_conteudo: { a: 999, b: null },
      }),
      false,
    );
    assertEquals(await state.get({ chave: "a" }), 1);
    assertEquals(await state.get({ chave: "b" }), null);
    assertEquals(
      await state.delete({
        chave: ["a", "b"],
        expected_conteudo: { a: 1, b: null },
      }),
      true,
    );
    await state.del_all();
    assertEquals(
      await state.get_all(),
      state instanceof InfosUser
        ? { InfosColetadas: 0, Nome: "", FollowUps: 0 }
        : {},
    );
  }
});

Deno.test("InfosUser roteia delete e del_all pela bridge fora do mock", async () => {
  const originalMock = Deno.env.get("MOCK");
  const originalCall = MicroApp.__bridge__.call;
  const originalCalls = MicroApp.__calls__;
  const calls: Array<{
    context_id: number;
    microapp_name: string;
    function_name: string;
    params: unknown;
  }> = [];

  try {
    Deno.env.delete("MOCK");
    MicroApp.__calls__ = [];
    MicroApp.__bridge__.call = (params: object) =>
      calls.push(params as typeof calls[number]);
    const module = await import(
      `./infosUser.ts?bridge-routing=${crypto.randomUUID()}`
    );
    const infos = new module.InfosUser();

    const deleting = infos.delete({
      chave: ["a", "b"],
      expected_conteudo: { a: null },
      expected_ausente: ["b"],
    });
    assertEquals(calls[0].microapp_name, "InfosUser");
    assertEquals(calls[0].function_name, "delete");
    assertEquals(calls[0].params, {
      chave: ["a", "b"],
      expected_conteudo: { a: null },
      expected_ausente: ["b"],
    });
    MicroApp.__bridge__.receive({
      type: "execution_result",
      context_id: calls[0].context_id,
      value: true,
    });
    assertEquals(await deleting, true);

    const deletingAll = infos.del_all();
    assertEquals(calls[1].microapp_name, "InfosUser");
    assertEquals(calls[1].function_name, "del_all");
    MicroApp.__bridge__.receive({
      type: "execution_result",
      context_id: calls[1].context_id,
      value: null,
    });
    assertEquals(await deletingAll, null);
  } finally {
    if (originalMock === undefined) Deno.env.delete("MOCK");
    else Deno.env.set("MOCK", originalMock);
    MicroApp.__bridge__.call = originalCall;
    MicroApp.__calls__ = originalCalls;
  }
});

Deno.test("VarsUser aceita somente strings e preserva conflito CAS", async () => {
  const vars = new VarsUser();
  assertEquals(await vars.get({ chave: "ausente" }), null);
  assertEquals(
    await vars.set({
      chave: "email",
      conteudo: "a@exemplo.com",
      expected_ausente: true,
    }),
    true,
  );
  assertEquals(
    await vars.update({
      update_dict: { nome: "Usuario" },
      expected_conteudos: { email: "incorreto" },
    }),
    false,
  );
  assertEquals(await vars.get_all(), { email: "a@exemplo.com" });
  await assertRejects(
    () => vars.set({ chave: "invalida", conteudo: 1 as never }),
    TypeError,
    "deve ter valor string",
  );
});

Deno.test("InfosUser preserva campos obrigatorios e os recria no del_all", async () => {
  const infos = new InfosUser();
  assertEquals(await infos.get_all(), {
    InfosColetadas: 0,
    Nome: "",
    FollowUps: 0,
  });
  await infos.set({ chave: "temporaria", conteudo: true });

  await assertRejects(
    () => infos.delete({ chave: "Nome" }),
    TypeError,
    "obrigatório",
  );
  await assertRejects(
    () =>
      infos.update({
        update_dict: { Nome: null },
        expected_conteudos: { Nome: "" },
      }),
    TypeError,
    "nao aceitam null em CAS",
  );
  await infos.del_all();

  assertEquals(await infos.get_all(), {
    InfosColetadas: 0,
    Nome: "",
    FollowUps: 0,
  });
});
