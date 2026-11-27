import { assert, assertEquals, assertMatch } from "@std/assert";
import { MicroApp } from "./base.ts";
import cronCorpusJson from "./scheduler.cron_corpus.json" with { type: "json" };
import {
  __schedulerTestSeam,
  type ContextoExecucao,
  type DefinicaoTarefa,
  type ExecucaoTarefa,
  type FalhaScheduler,
  type SchedulerCronCorpusCase,
  SchedulerMetodos,
  type SchedulerMockConfig,
  type SchedulerMockInvocacao,
  type SchedulerMockResultado,
  type StatusExecucao,
} from "./scheduler.ts";

const CRON_CORPUS = cronCorpusJson.cases as SchedulerCronCorpusCase[];
const PIPELINE_METADATA = {
  destino: "privado" as const,
  rota: { canal: "telegram" as const, id_interface: "interface-1" },
};
const DIRECT_METADATA = PIPELINE_METADATA;

type SchedulerTestConfig =
  & Omit<
    SchedulerMockConfig,
    "agora" | "gerar_uuid"
  >
  & {
    executar?: (
      chamada: SchedulerMockInvocacao,
    ) => SchedulerMockResultado | Promise<SchedulerMockResultado>;
  };

function uuidGenerator(): () => string {
  let next = 1;
  return () => `00000000-0000-4000-8000-${String(next++).padStart(12, "0")}`;
}

function ambiente(
  initial: string,
  config: SchedulerTestConfig = {},
): {
  scheduler: SchedulerMetodos;
  setNow: (value: string) => void;
} {
  let now = new Date(initial);
  return {
    scheduler: new SchedulerMetodos({
      validar_rota: () => true,
      ...config,
      agora: () => new Date(now),
      gerar_uuid: uuidGenerator(),
    }),
    setNow: (value) => {
      now = new Date(value);
    },
  };
}

function processarMock(
  scheduler: SchedulerMetodos,
): Promise<{ materializadas: number; executadas: number }> {
  return __schedulerTestSeam.processar(scheduler);
}

function modelo(
  capacidade = 100,
  contarTokens: (texto: string) => number = (texto) => texto.length,
): NonNullable<SchedulerMockConfig["modelo"]> {
  return {
    capacidade_entrada_disponivel_tokens: () => capacidade,
    contar_tokens: contarTokens,
  };
}

function assertFalha(value: unknown): asserts value is FalhaScheduler {
  assert(typeof value === "object" && value !== null && "success" in value);
  assertEquals((value as FalhaScheduler).success, false);
  assert(typeof (value as FalhaScheduler).error === "string");
}

async function listarTarefas(
  scheduler: SchedulerMetodos,
): Promise<DefinicaoTarefa[]> {
  const result = await scheduler.listar_tarefas({ pagina: 1, limite: 100 });
  assert(Array.isArray(result));
  return result;
}

async function listarExecucoes(
  scheduler: SchedulerMetodos,
  scheduleId: string,
): Promise<ExecucaoTarefa[]> {
  const result = await scheduler.listar_execucoes({
    schedule_id: scheduleId,
    pagina: 1,
    limite: 100,
  });
  assert(Array.isArray(result));
  return result;
}

Deno.test("scheduler preserva metodosagendados e o nome da bridge", () => {
  const app = new MicroApp();
  assert(app.metodosagendados instanceof SchedulerMetodos);
  assertEquals(app.metodosagendados.constructor.name, "SchedulerMetodos");
});

Deno.test("scheduler publica estrategias e estados oficiais", () => {
  const estados: StatusExecucao[] = [
    "pending_dispatch",
    "pending",
    "claimed",
    "executing",
    "succeeded",
    "failed",
    "uncertain",
    "cancelled",
  ];
  assertEquals(estados.length, 8);
});

Deno.test("agenda metodo_direto one-shot com timezone e preserva microssegundos", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z");
  const parametros = { usuario: { id: "usuario-1" } };
  const result = await scheduler.agenda_tarefa({
    method_name: " enviar_lembrete ",
    parametros,
    estrategia: "metodo_direto",
    execution_date: " 2026-08-10T09:30:00.123456-03:00 ",
    metadados: { ...DIRECT_METADATA, origem: { tipo: "teste" } },
  });

  assert(result.success);
  assertMatch(result.data.schedule_id, /^[0-9a-f-]{36}$/);
  assertEquals(
    result.data.proxima_execucao,
    "2026-08-10T12:30:00.123456+00:00",
  );
  parametros.usuario.id = "mutado";
  const first = await listarTarefas(scheduler);
  assertEquals(first[0], {
    schedule_id: "00000000-0000-4000-8000-000000000001",
    metodo: "enviar_lembrete",
    parametros: { usuario: { id: "usuario-1" } },
    estrategia: "metodo_direto",
    execution_date: "2026-08-10T12:30:00.123456+00:00",
    proxima_execucao: "2026-08-10T12:30:00.123456+00:00",
    metadados: {
      destino: "privado",
      rota: { canal: "telegram", id_interface: "interface-1" },
      origem: { tipo: "teste" },
    },
  });

  (first[0].metadados!.origem as { tipo: string }).tipo = "mutado";
  assertEquals(
    (await listarTarefas(scheduler))[0].metadados,
    {
      destino: "privado",
      rota: { canal: "telegram", id_interface: "interface-1" },
      origem: { tipo: "teste" },
    },
  );
});

Deno.test("metodo_direto exige rota e Chatwoot exige inbox e conversa", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z");
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "sem_rota",
      parametros: {},
      estrategia: "metodo_direto",
      execution_date: "2026-08-10T12:00:00Z",
    } as never),
  );
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "chatwoot_incompleto",
      parametros: {},
      estrategia: "metodo_direto",
      execution_date: "2026-08-10T12:00:00Z",
      metadados: {
        destino: "privado",
        rota: { canal: "chatwoot", id_interface: "interface-1" },
      },
    } as never),
  );
  const valid = await scheduler.agenda_tarefa({
    method_name: "chatwoot_completo",
    parametros: {},
    estrategia: "metodo_direto",
    execution_date: "2026-08-10T12:00:00Z",
    metadados: {
      destino: "privado",
      rota: {
        canal: "chatwoot",
        id_interface: "interface-1",
        inbox_id: 12,
        conversation_id: "34",
      },
    },
  });
  assert(valid.success);
  assertEquals((await listarTarefas(scheduler))[0].metadados.rota, {
    canal: "chatwoot",
    id_interface: "interface-1",
    inbox_id: "12",
    conversation_id: "34",
  });
});

Deno.test("mock exige validador autoritativo de rota", async () => {
  const scheduler = new SchedulerMetodos({
    agora: () => new Date("2026-08-07T12:00:00Z"),
  });
  const result = await scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_direto",
    execution_date: "2026-08-10T12:00:00Z",
    metadados: DIRECT_METADATA,
  });

  assertFalha(result);
  assertMatch(result.error, /requer validar_rota/);
});

Deno.test("rota preserva thread e reply e rejeita identidades conflitantes", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z", {
    modelo: modelo(100),
  });
  const created = await scheduler.agenda_receita({
    receita: "consultar",
    execution_date: "2026-08-10T12:00:00Z",
    metadados: {
      destino: "mesma_conversa",
      id_grupo: " grupo-1 ",
      canal: "telegram",
      id_interface: "interface-1",
      message_thread_id: 7,
      rota: {
        canal: "telegram",
        id_interface: "interface-1",
        id_grupo: "grupo-1",
        message_thread_id: "7",
        reply_to_message_id: 99,
      },
    },
  });
  assert(created.success);
  assertEquals((await listarTarefas(scheduler))[0].metadados, {
    destino: "mesma_conversa",
    id_grupo: "grupo-1",
    canal: "telegram",
    id_interface: "interface-1",
    message_thread_id: "7",
    reply_to_message_id: "99",
    rota: {
      canal: "telegram",
      id_interface: "interface-1",
      id_grupo: "grupo-1",
      message_thread_id: "7",
      reply_to_message_id: "99",
    },
  });

  for (
    const metadados of [
      {
        destino: "privado",
        canal: "whatsapp",
        rota: { canal: "telegram", id_interface: "interface-1" },
      },
      {
        destino: "privado",
        id_interface: "interface-2",
        rota: { canal: "telegram", id_interface: "interface-1" },
      },
      {
        destino: "mesma_conversa",
        rota: { canal: "telegram", id_interface: "interface-1" },
      },
    ]
  ) {
    assertFalha(
      await scheduler.agenda_receita({
        receita: "consultar",
        execution_date: "2026-08-10T13:00:00Z",
        metadados,
      } as never),
    );
  }
});

Deno.test("agenda_tarefa exige estrategia oficial e rejeita background", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z");
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "processar",
      parametros: {},
      execution_date: "2026-08-10T12:00:00Z",
      background: true,
    } as never),
  );
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "processar",
      parametros: {},
      execution_date: "2026-08-10T12:00:00Z",
    } as never),
  );
  assertEquals(await listarTarefas(scheduler), []);
});

Deno.test("metodo_pipeline exige modelo real configurado e limita contexto a 20 por cento", async () => {
  const semModelo = ambiente("2026-08-07T12:00:00Z").scheduler;
  const missing = await semModelo.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_pipeline",
    contexto_execucao: "contexto",
    metadados: PIPELINE_METADATA,
    execution_date: "2026-08-10T12:00:00Z",
  });
  assertFalha(missing);
  assertMatch(missing.error, /configuracao deterministica de modelo/);

  const { scheduler } = ambiente("2026-08-07T12:00:00Z", {
    modelo: modelo(100),
  });
  const exact = await scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_pipeline",
    contexto_execucao: "x".repeat(20),
    metadados: PIPELINE_METADATA,
    execution_date: "2026-08-10T12:00:00Z",
  });
  const over = await scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_pipeline",
    contexto_execucao: "x".repeat(21),
    metadados: PIPELINE_METADATA,
    execution_date: "2026-08-10T13:00:00Z",
  });
  const livechat = await scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_pipeline",
    contexto_execucao: "contexto",
    execution_date: "2026-08-10T14:00:00Z",
    metadados: {
      destino: "privado",
      rota: { canal: "livechat", id_interface: "interface-livechat" },
    },
  } as never);
  assert(exact.success);
  assertFalha(livechat);
  assertFalha(over);
  assertEquals(
    (await listarTarefas(scheduler))[0].estrategia,
    "metodo_pipeline",
  );
});

Deno.test("agenda_receita cria receita_pipeline e rejeita alvo de metodo", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z", {
    modelo: modelo(100),
  });
  const result = await scheduler.agenda_receita({
    receita: "consultar e avisar",
    execution_date: "2026-08-10T12:00:00Z",
    metadados: {
      destino: "privado",
      rota: { canal: "telegram", id_interface: "interface-1" },
    },
  });
  const withMethod = await scheduler.agenda_receita({
    receita: "consultar",
    method_name: "sentinela",
    execution_date: "2026-08-10T13:00:00Z",
    metadados: {
      destino: "privado",
      rota: { canal: "telegram", id_interface: "interface-1" },
    },
  } as never);
  const withoutRoute = await scheduler.agenda_receita({
    receita: "consultar",
    execution_date: "2026-08-10T14:00:00Z",
  } as never);
  const livechatRecipe = await scheduler.agenda_receita({
    receita: "consultar",
    execution_date: "2026-08-10T15:00:00Z",
    metadados: {
      destino: "privado",
      rota: { canal: "livechat", id_interface: "interface-livechat" },
    },
  } as never);

  assert(result.success);
  assertFalha(withMethod);
  assertFalha(withoutRoute);
  assertFalha(livechatRecipe);
  assertEquals(
    (await listarTarefas(scheduler))[0].estrategia,
    "receita_pipeline",
  );
  assertEquals(
    (await listarTarefas(scheduler))[0].receita,
    "consultar e avisar",
  );
});

Deno.test("JSON estrito rejeita valores que JSON.stringify alteraria", async () => {
  const invalidValues: unknown[] = [
    { valor: undefined },
    { valor: Number.NaN },
    { valor: Number.POSITIVE_INFINITY },
    { valor: () => undefined },
    { valor: 1n },
    { valor: Symbol("x") },
    { valor: "nul\0aqui" },
    { valor: "\ud800" },
    Object.assign(new Date(), { valor: 1 }),
  ];
  const sparse = Array(1);
  invalidValues.push({ sparse });
  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;
  invalidValues.push(cyclic);

  for (const parametros of invalidValues) {
    const { scheduler } = ambiente("2026-08-07T12:00:00Z");
    assertFalha(
      await scheduler.agenda_tarefa({
        method_name: "processar",
        parametros,
        estrategia: "metodo_direto",
        metadados: DIRECT_METADATA,
        execution_date: "2026-08-10T12:00:00Z",
      } as never),
    );
  }

  const nulKey = { ["chave\0"]: "valor" };
  const { scheduler } = ambiente("2026-08-07T12:00:00Z");
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "processar",
      parametros: nulKey,
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-10T12:00:00Z",
    }),
  );
});

Deno.test("textos do scheduler rejeitam NUL e Unicode invalido", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z", {
    modelo: modelo(),
  });
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "processar\0agora",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-10T12:00:00Z",
    }),
  );
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "processar",
      parametros: {},
      estrategia: "metodo_pipeline",
      contexto_execucao: "contexto\ud800",
      metadados: PIPELINE_METADATA,
      execution_date: "2026-08-10T13:00:00Z",
    }),
  );
  assertFalha(
    await scheduler.agenda_receita({
      receita: "receita\0invalida",
      metadados: PIPELINE_METADATA,
      execution_date: "2026-08-10T14:00:00Z",
    }),
  );
});

Deno.test("limites de parametros e metadados medem JSON UTF-8 exato", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z");
  const exactParams = { x: "a".repeat(256 * 1024 - 8) };
  const overParams = { x: "a".repeat(256 * 1024 - 7) };
  assert(
    (await scheduler.agenda_tarefa({
      method_name: "exato",
      parametros: exactParams,
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-10T12:00:00Z",
    })).success,
  );
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "excedente",
      parametros: overParams,
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-10T13:00:00Z",
    }),
  );

  const exactMetadata = {
    ...DIRECT_METADATA,
    x: "á".repeat((128 * 1024 - 92) / 2),
    y: "",
  };
  assert(
    (await scheduler.agenda_tarefa({
      method_name: "metadata",
      parametros: {},
      estrategia: "metodo_direto",
      execution_date: "2026-08-10T14:00:00Z",
      metadados: exactMetadata,
    })).success,
  );
  exactMetadata.x = "mutado";
  assert(
    (await listarTarefas(scheduler)).some((item) =>
      item.metadados && (item.metadados.x as string).length > 60_000
    ),
  );
});

Deno.test("datas exigem timezone, respeitam offset e preservam fracao", async () => {
  const { scheduler } = ambiente("2026-08-10T12:00:00Z");
  const positive = await scheduler.agenda_tarefa({
    method_name: "positivo",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-10T15:00:00.1200+02:00",
  });
  const negative = await scheduler.agenda_tarefa({
    method_name: "negativo",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-10T09:30:00-04:00",
  });
  assert(positive.success);
  assert(negative.success);
  assertEquals(
    positive.data.proxima_execucao,
    "2026-08-10T13:00:00.1200+00:00",
  );
  assertEquals(negative.data.proxima_execucao, "2026-08-10T13:30:00+00:00");
  const zeroFraction = await scheduler.agenda_tarefa({
    method_name: "fracao_zero",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-10T14:00:00.000000Z",
  });
  assert(zeroFraction.success);
  assertEquals(
    zeroFraction.data.proxima_execucao,
    "2026-08-10T14:00:00.000000+00:00",
  );
  const withoutTimezone = await scheduler.agenda_tarefa({
    method_name: "sem_timezone",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-10T14:00:00",
  });
  assertFalha(withoutTimezone);
  assertMatch(withoutTimezone.error, /timezone explicito/);
  const endWithoutTimezone = await scheduler.agenda_tarefa({
    method_name: "fim_sem_timezone",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    cron: "0 9 * * *",
    timezone: "UTC",
    fim: "2026-08-11T14:00:00",
  });
  assertFalha(endWithoutTimezone);
  assertMatch(endWithoutTimezone.error, /timezone explicito/);
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "passado",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-10T08:59:59-03:00",
    }),
  );
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "invalido",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-02-30T12:00:00Z",
    }),
  );
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "precisao_excessiva",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-10T13:00:00.1234567Z",
    }),
  );
});

Deno.test("cron usa corpus empacotado e rejeita vetor sem prova", async () => {
  const bundledCorpus = ambiente("2026-01-01T00:00:00Z").scheduler;
  const supported = await bundledCorpus.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    cron: "0 9 1-7 * MON",
    timezone: "UTC",
  });
  assert(supported.success);
  const unsupported = await bundledCorpus.agenda_tarefa({
    method_name: "sem_vetor",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    cron: "1 9 1-7 * MON",
    timezone: "UTC",
  });
  assertFalha(unsupported);
  assertMatch(unsupported.error, /sem paridade cron comprovada/);

  for (const caso of CRON_CORPUS) {
    const { scheduler } = ambiente(caso.depois_de, {});
    const result = await scheduler.agenda_tarefa({
      method_name: "processar",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      cron: caso.cron,
      timezone: caso.timezone,
      ...(caso.fim ? { fim: caso.fim } : {}),
    });
    if (caso.erro || caso.proxima_execucao === null) {
      assertFalha(result);
    } else {
      assert(
        result.success,
        `${caso.cron} em ${caso.depois_de}: ${
          result.success ? "" : result.error
        }`,
      );
      assertEquals(result.data.proxima_execucao, caso.proxima_execucao);
    }
  }

  const { scheduler } = ambiente("2026-01-01T00:00:00Z", {});
  assertFalha(
    await scheduler.agenda_tarefa({
      method_name: "processar",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      cron: "0 0 * * * *",
      timezone: "UTC",
    }),
  );
});

Deno.test("timezone usa canonicalizacao autoritativa do corpus", async () => {
  const aliasCase = CRON_CORPUS.find((item) =>
    item.timezone === "Brazil/East"
  )!;
  const { scheduler } = ambiente(aliasCase.depois_de, {});
  const result = await scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    cron: aliasCase.cron,
    timezone: aliasCase.timezone,
  });
  assert(result.success);
  assertEquals(
    (await listarTarefas(scheduler))[0].timezone,
    "America/Sao_Paulo",
  );

  const unknown = await scheduler.agenda_tarefa({
    method_name: "desconhecido",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    cron: "0 9 * * *",
    timezone: "Mars/Olympus_Mons",
  });
  assertFalha(unknown);
});

Deno.test("limites operacionais usam zero como ilimitado", async () => {
  const unlimited = ambiente("2026-08-07T12:00:00Z").scheduler;
  for (let hour = 13; hour < 17; hour++) {
    assert(
      (await unlimited.agenda_tarefa({
        method_name: `m${hour}`,
        parametros: {},
        estrategia: "metodo_direto",
        metadados: DIRECT_METADATA,
        execution_date: `2026-08-07T${hour}:00:00Z`,
      })).success,
    );
  }

  const active = ambiente("2026-08-07T12:00:00Z", {
    limites: { definicoes_ativas: 1, criacoes_por_minuto: 0 },
  }).scheduler;
  const first = await active.agenda_tarefa({
    method_name: "um",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-07T13:00:00Z",
  });
  assert(first.success);
  assertFalha(
    await active.agenda_tarefa({
      method_name: "dois",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-07T14:00:00Z",
    }),
  );
  assert(
    (await active.cancelar_tarefa_por_id({
      schedule_id: first.data.schedule_id,
    })).success,
  );
  assert(
    (await active.agenda_tarefa({
      method_name: "dois",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-07T14:00:00Z",
    })).success,
  );
});

Deno.test("limite de criacoes por minuto permanece apos cancelamento", async () => {
  const env = ambiente("2026-08-07T12:00:00Z", {
    limites: { criacoes_por_minuto: 1 },
  });
  const first = await env.scheduler.agenda_tarefa({
    method_name: "um",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-07T13:00:00Z",
  });
  assert(first.success);
  await env.scheduler.cancelar_tarefa_por_id({
    schedule_id: first.data.schedule_id,
  });
  assertFalha(
    await env.scheduler.agenda_tarefa({
      method_name: "dois",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-07T14:00:00Z",
    }),
  );
  env.setNow("2026-08-07T12:01:01Z");
  assert(
    (await env.scheduler.agenda_tarefa({
      method_name: "dois",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-07T14:00:00Z",
    })).success,
  );
});

Deno.test("cancelamento aplica trim e e idempotente por ID e metodo", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z");
  const created = await scheduler.agenda_tarefa({
    method_name: " processar ",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-07T13:00:00Z",
  });
  assert(created.success);
  const expected = {
    success: true,
    data: { schedule_id: created.data.schedule_id },
  } as const;
  assertEquals(
    await scheduler.cancelar_tarefa_por_id({
      schedule_id: ` ${created.data.schedule_id} `,
    }),
    expected,
  );
  assertEquals(
    await scheduler.cancelar_tarefa_por_id({
      schedule_id: created.data.schedule_id,
    }),
    expected,
  );
  assertEquals(
    await scheduler.cancelar_tarefa({ method_name: " processar " }),
    expected,
  );
  assertFalha(
    await scheduler.cancelar_tarefa_por_id({
      schedule_id: "nao-e-uuid",
    }),
  );
});

Deno.test("editar valida em copia e preserva estrategia", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z", {
    modelo: modelo(),
  });
  const created = await scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: { versao: 1 },
    estrategia: "metodo_pipeline",
    contexto_execucao: "contexto inicial",
    metadados: PIPELINE_METADATA,
    execution_date: "2026-08-10T12:00:00Z",
  });
  assert(created.success);
  const invalid = await scheduler.editar_tarefa({
    schedule_id: created.data.schedule_id,
    parametros: { versao: 2 },
    receita: "nao permitido",
  });
  assertFalha(invalid);
  assertFalha(
    await scheduler.editar_tarefa({
      schedule_id: created.data.schedule_id,
      cron: "0 9 * * *",
      timezone: "UTC",
    } as never),
  );
  assertEquals((await listarTarefas(scheduler))[0].parametros, { versao: 1 });

  const timezoneLessEdit = await scheduler.editar_tarefa({
    schedule_id: ` ${created.data.schedule_id} `,
    parametros: { versao: 2 },
    contexto_execucao: "contexto atualizado",
    execution_date: "2026-08-11T09:00:00",
  });
  assertFalha(timezoneLessEdit);
  assertMatch(timezoneLessEdit.error, /timezone explicito/);
  assertEquals((await listarTarefas(scheduler))[0].parametros, { versao: 1 });

  const edited = await scheduler.editar_tarefa({
    schedule_id: ` ${created.data.schedule_id} `,
    parametros: { versao: 2 },
    contexto_execucao: "contexto atualizado",
    execution_date: "2026-08-11T09:00:00-03:00",
  });
  assert(edited.success);
  assertEquals(edited.data.proxima_execucao, "2026-08-11T12:00:00+00:00");
  assertEquals(
    (await listarTarefas(scheduler))[0].estrategia,
    "metodo_pipeline",
  );
});

Deno.test("mock rejeita UUID duplicado no seam deterministico", async () => {
  const repeated = "00000000-0000-4000-8000-000000000001";
  const scheduler = new SchedulerMetodos({
    agora: () => new Date("2026-08-07T12:00:00Z"),
    gerar_uuid: () => repeated,
    validar_rota: () => true,
  });
  const first = await scheduler.agenda_tarefa({
    method_name: "primeiro",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-07T13:00:00Z",
  });
  const second = await scheduler.agenda_tarefa({
    method_name: "segundo",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-07T14:00:00Z",
  });

  assert(first.success);
  assertFalha(second);
  assertMatch(second.error, /UUID duplicado/);
});

Deno.test("mock materializa one-shot, fornece contexto e congela resultado", async () => {
  const holder: { scheduler?: SchedulerMetodos } = {};
  const returned = { nested: { ok: true } };
  const env = ambiente("2026-08-07T12:00:00Z", {
    executar: async ({ contexto }) => {
      assertEquals(await holder.scheduler?.contexto_execucao({}), contexto);
      return { status: "succeeded", resultado: returned };
    },
  });
  const scheduler = env.scheduler;
  holder.scheduler = scheduler;
  const created = await scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: { valor: 1 },
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-07T12:01:00Z",
  });
  assert(created.success);
  env.setNow("2026-08-07T12:01:00Z");
  assertEquals(await processarMock(scheduler), {
    materializadas: 1,
    executadas: 1,
  });
  returned.nested.ok = false;

  assertEquals(await listarTarefas(scheduler), []);
  const executions = await listarExecucoes(scheduler, created.data.schedule_id);
  assertEquals(executions.length, 1);
  assertEquals(executions[0].status, "succeeded");
  assertEquals(executions[0].resultado, { nested: { ok: true } });
  assertEquals(executions[0].attempt, 1);
  assertMatch(executions[0].execution_id, /^[0-9a-f-]{36}$/);
  assertMatch(executions[0].idempotency_key, /^[0-9a-f-]{36}$/);
  assert(executions[0].idempotency_key !== executions[0].execution_id);
  assert(executions[0].idempotency_key !== executions[0].schedule_id);
  assertEquals(await scheduler.contexto_execucao({}), null);
});

Deno.test("resultado aceita 64 KiB e falha sem truncar em 64 KiB mais um", async () => {
  async function run(contentLength: number): Promise<ExecucaoTarefa> {
    const env = ambiente("2026-08-07T12:00:00Z", {
      executar: () => ({
        status: "succeeded",
        resultado: "x".repeat(contentLength),
      }),
    });
    const created = await env.scheduler.agenda_tarefa({
      method_name: "processar",
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: "2026-08-07T12:01:00Z",
    });
    assert(created.success);
    env.setNow("2026-08-07T12:01:00Z");
    await processarMock(env.scheduler);
    return (await listarExecucoes(env.scheduler, created.data.schedule_id))[0];
  }

  assertEquals((await run(64 * 1024 - 2)).status, "succeeded");
  const over = await run(64 * 1024 - 1);
  assertEquals(over.status, "failed");
  if (over.status === "failed") {
    assertEquals(over.erro_codigo, "result_too_large");
    assertEquals(over.resultado, null);
  }
});

Deno.test("resultados failed e uncertain usam JSON estrito, clone e limite", async () => {
  const returnedFailed = { nested: { preserved: true } };
  const returnedUncertain = { nested: { preserved: true } };
  const outcomes: SchedulerMockResultado[] = [
    {
      status: "failed",
      resultado: returnedFailed,
      erro_codigo: "method_failed",
      erro_resumo: "falha",
    },
    {
      status: "uncertain",
      resultado: returnedUncertain,
      erro_codigo: "result_uncertain",
      erro_resumo: "resultado incerto",
    },
    {
      status: "failed",
      resultado: "x".repeat(64 * 1024 - 1),
      erro_codigo: "method_failed",
      erro_resumo: "falha",
    },
    {
      status: "uncertain",
      resultado: { invalid: Number.NaN } as never,
      erro_codigo: "result_uncertain",
      erro_resumo: "resultado incerto",
    },
  ];
  const env = ambiente("2026-08-07T12:00:00Z", {
    executar: () => outcomes.shift()!,
  });
  const ids: string[] = [];
  for (const minute of [1, 2, 3, 4]) {
    const created = await env.scheduler.agenda_tarefa({
      method_name: `processar_${minute}`,
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: `2026-08-07T12:0${minute}:00Z`,
    });
    assert(created.success);
    ids.push(created.data.schedule_id);
  }

  for (const minute of [1, 2, 3, 4]) {
    env.setNow(`2026-08-07T12:0${minute}:00Z`);
    await processarMock(env.scheduler);
  }
  returnedFailed.nested.preserved = false;
  returnedUncertain.nested.preserved = false;

  const executions = await Promise.all(
    ids.map(async (id) => (await listarExecucoes(env.scheduler, id))[0]),
  );
  assertEquals(executions[0].status, "failed");
  assertEquals(executions[0].resultado, { nested: { preserved: true } });
  assertEquals(executions[1].status, "uncertain");
  assertEquals(executions[1].resultado, { nested: { preserved: true } });
  assertEquals(executions[2].status, "failed");
  assertEquals(
    executions[2].status === "failed" && executions[2].erro_codigo,
    "result_too_large",
  );
  assertEquals(executions[2].resultado, null);
  assertEquals(executions[3].status, "failed");
  assertEquals(
    executions[3].status === "failed" && executions[3].erro_codigo,
    "result_invalid_json",
  );
  assertEquals(executions[3].resultado, null);
});

Deno.test("erro e sanitizado e truncado em fronteira UTF-8", async () => {
  const outcomes: SchedulerMockResultado[] = [
    {
      status: "failed",
      erro_codigo: "method_failed",
      erro_resumo: "á".repeat(40_000),
    },
    {
      status: "failed",
      erro_codigo: "method_failed",
      erro_resumo: "SELECT secret FROM tabela",
    },
  ];
  const env = ambiente("2026-08-07T12:00:00Z", {
    executar: () => outcomes.shift()!,
  });
  const ids: string[] = [];
  for (const minute of [1, 2]) {
    const result = await env.scheduler.agenda_tarefa({
      method_name: `processar_${minute}`,
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: `2026-08-07T12:0${minute}:00Z`,
    });
    assert(result.success);
    ids.push(result.data.schedule_id);
  }
  env.setNow("2026-08-07T12:01:00Z");
  await processarMock(env.scheduler);
  env.setNow("2026-08-07T12:02:00Z");
  await processarMock(env.scheduler);
  const first = (await listarExecucoes(env.scheduler, ids[0]))[0];
  const second = (await listarExecucoes(env.scheduler, ids[1]))[0];
  assert(first.status === "failed" && second.status === "failed");
  assert(new TextEncoder().encode(first.erro_resumo).length <= 64 * 1024);
  assertMatch(first.erro_resumo, /\[truncado\]$/);
  assertEquals(
    second.erro_resumo,
    "A execucao falhou. Consulte os registros internos para mais detalhes.",
  );
});

Deno.test("cron faz catch-up unico e nao sobrepoe execucao", async () => {
  let release!: (result: SchedulerMockResultado) => void;
  const env = ambiente("2026-08-06T07:30:00Z", {
    executar: () =>
      new Promise<SchedulerMockResultado>((resolve) => {
        release = resolve;
      }),
  });
  const created = await env.scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    cron: "0 * * * *",
    timezone: "UTC",
  });
  assert(created.success);
  env.setNow("2026-08-06T10:30:00Z");
  const processing = processarMock(env.scheduler);
  await Promise.resolve();
  assertEquals(await processarMock(env.scheduler), {
    materializadas: 0,
    executadas: 0,
  });
  assertEquals(
    (await listarExecucoes(env.scheduler, created.data.schedule_id)).length,
    1,
  );
  release({
    status: "failed",
    erro_codigo: "method_failed",
    erro_resumo: "falha conhecida",
  });
  assertEquals(await processing, { materializadas: 1, executadas: 1 });
  const definition = (await listarTarefas(env.scheduler))[0];
  assertEquals(definition.proxima_execucao, "2026-08-06T11:00:00+00:00");
  assertEquals(
    (await listarExecucoes(env.scheduler, created.data.schedule_id))[0]
      .scheduled_for,
    "2026-08-06T08:00:00+00:00",
  );
});

Deno.test("recorrencia continua na janela seguinte depois de falha", async () => {
  let call = 0;
  const env = ambiente("2026-08-10T08:00:00Z", {
    executar: () =>
      ++call === 1
        ? {
          status: "failed",
          erro_codigo: "method_failed",
          erro_resumo: "falha",
        }
        : { status: "succeeded", resultado: { ok: true } },
  });
  const created = await env.scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    cron: "0 9 * * *",
    timezone: "UTC",
  });
  assert(created.success);
  env.setNow("2026-08-10T09:00:00Z");
  await processarMock(env.scheduler);
  env.setNow("2026-08-11T09:00:00Z");
  await processarMock(env.scheduler);
  assertEquals(
    (await listarExecucoes(env.scheduler, created.data.schedule_id)).map((
      item,
    ) => item.status),
    ["succeeded", "failed"],
  );
  assertEquals(
    (await listarTarefas(env.scheduler))[0].proxima_execucao,
    "2026-08-12T09:00:00+00:00",
  );
});

Deno.test("cancelamento de one-shot materializado pendente e idempotente", async () => {
  const env = ambiente("2026-08-07T12:00:00Z");
  const created = await env.scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_direto",
    metadados: DIRECT_METADATA,
    execution_date: "2026-08-07T12:01:00Z",
  });
  assert(created.success);
  env.setNow("2026-08-07T12:01:00Z");
  assertEquals(await processarMock(env.scheduler), {
    materializadas: 1,
    executadas: 0,
  });
  assertEquals(await listarTarefas(env.scheduler), []);
  assert(
    (await env.scheduler.cancelar_tarefa_por_id({
      schedule_id: created.data.schedule_id,
    })).success,
  );
  assert(
    (await env.scheduler.cancelar_tarefa_por_id({
      schedule_id: created.data.schedule_id,
    })).success,
  );
  assertEquals(
    (await listarExecucoes(env.scheduler, created.data.schedule_id))[0].status,
    "cancelled",
  );
});

Deno.test("orcamento de modelo e revalidado no disparo", async () => {
  let capacidade = 100;
  let invoked = false;
  const env = ambiente("2026-08-07T12:00:00Z", {
    modelo: {
      capacidade_entrada_disponivel_tokens: () => capacidade,
      contar_tokens: (texto) => texto.length,
    },
    executar: () => {
      invoked = true;
      return { status: "succeeded", resultado: null };
    },
  });
  const created = await env.scheduler.agenda_tarefa({
    method_name: "processar",
    parametros: {},
    estrategia: "metodo_pipeline",
    contexto_execucao: "x".repeat(20),
    metadados: PIPELINE_METADATA,
    execution_date: "2026-08-07T12:01:00Z",
  });
  assert(created.success);
  capacidade = 50;
  env.setNow("2026-08-07T12:01:00Z");
  await processarMock(env.scheduler);
  assertEquals(invoked, false);
  const execution = (await listarExecucoes(
    env.scheduler,
    created.data.schedule_id,
  ))[0];
  assert(execution.status === "failed");
  assertEquals(execution.erro_codigo, "pipeline_text_invalid");
});

Deno.test("paginacao, historico e contexto validam trim e campos", async () => {
  const { scheduler } = ambiente("2026-08-07T12:00:00Z");
  for (let hour = 13; hour <= 15; hour++) {
    await scheduler.agenda_tarefa({
      method_name: `m${hour}`,
      parametros: {},
      estrategia: "metodo_direto",
      metadados: DIRECT_METADATA,
      execution_date: `2026-08-07T${hour}:00:00Z`,
    });
  }
  const page = await scheduler.listar_tarefas({ pagina: 1, limite: 2 });
  assert(Array.isArray(page));
  assertEquals(page.length, 2);
  assertFalha(await scheduler.listar_tarefas({ pagina: 0, limite: 10 }));
  assertFalha(await scheduler.listar_tarefas({ pagina: 1, limite: 101 }));
  assertFalha(await scheduler.contexto_execucao({ extra: true } as never));

  const context: ContextoExecucao = {
    schedule_id: "00000000-0000-4000-8000-000000000001",
    execution_id: "00000000-0000-4000-8000-000000000004",
    scheduled_for: "2026-08-07T13:00:00+00:00",
    attempt: 1,
    idempotency_key: "scheduler:key",
  };
  scheduler._contexto_execucao = context;
  assertEquals(await scheduler.contexto_execucao({}), context);
});
