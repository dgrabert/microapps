import type {
  AgendarReceitaParams,
  AgendarTarefaParams,
  DefinicaoTarefa,
  EditarTarefaParams,
  ExecucaoTarefa,
} from "./scheduler.ts";

const route = {
  destino: "privado" as const,
  rota: { canal: "telegram" as const, id_interface: "interface-1" },
};

const sameConversation = {
  destino: "mesma_conversa" as const,
  id_grupo: "grupo-1",
  message_thread_id: 7,
  reply_to_message_id: "mensagem-1",
  rota: { canal: "telegram" as const, id_interface: "interface-1" },
};

const direct = {
  method_name: "processar",
  parametros: { id: 1 },
  estrategia: "metodo_direto",
  metadados: route,
  execution_date: "2026-08-10T12:00:00Z",
} satisfies AgendarTarefaParams;

// @ts-expect-error metodo_direto exige rota de entrega.
const directWithoutRoute: AgendarTarefaParams = {
  method_name: "processar",
  parametros: {},
  estrategia: "metodo_direto",
  execution_date: "2026-08-10T12:00:00Z",
};

const directChatwoot = {
  method_name: "processar",
  parametros: {},
  estrategia: "metodo_direto",
  execution_date: "2026-08-10T12:00:00Z",
  metadados: {
    destino: "privado",
    rota: {
      canal: "chatwoot",
      id_interface: "interface-1",
      inbox_id: 12,
      conversation_id: 34,
    },
  },
} satisfies AgendarTarefaParams;

const directChatwootWithoutConversation: AgendarTarefaParams = {
  method_name: "processar",
  parametros: {},
  estrategia: "metodo_direto",
  execution_date: "2026-08-10T12:00:00Z",
  metadados: {
    destino: "privado",
    // @ts-expect-error rota Chatwoot exige inbox_id e conversation_id.
    rota: { canal: "chatwoot", id_interface: "interface-1", inbox_id: 12 },
  },
};

const pipeline = {
  method_name: "processar",
  parametros: {},
  estrategia: "metodo_pipeline",
  contexto_execucao: "contexto",
  metadados: {
    destino: "privado",
    rota: { canal: "telegram", id_interface: "interface-1" },
  },
  cron: "0 9 * * *",
  timezone: "UTC",
} satisfies AgendarTarefaParams;

const recipe = {
  receita: "consultar e avisar",
  cron: "0 9 * * *",
  timezone: "UTC",
  metadados: {
    destino: "privado",
    rota: { canal: "telegram", id_interface: "interface-1" },
  },
} satisfies AgendarReceitaParams;

const groupRecipe = {
  receita: "consultar e avisar no grupo",
  execution_date: "2026-08-10T12:00:00Z",
  metadados: sameConversation,
} satisfies AgendarReceitaParams;

const groupRouteOnly = {
  receita: "consultar e avisar no grupo",
  execution_date: "2026-08-10T12:00:00Z",
  metadados: {
    destino: "mesma_conversa",
    rota: {
      canal: "telegram",
      id_interface: "interface-1",
      id_grupo: "grupo-1",
    },
  },
} satisfies AgendarReceitaParams;

const groupWithoutId: AgendarReceitaParams = {
  receita: "consultar e avisar no grupo",
  execution_date: "2026-08-10T12:00:00Z",
  // @ts-expect-error mesma_conversa exige id_grupo nos metadados ou na rota.
  metadados: {
    destino: "mesma_conversa",
    rota: { canal: "telegram", id_interface: "interface-1" },
  },
};

const groupEdit = {
  schedule_id: "schedule",
  metadados: sameConversation,
} satisfies EditarTarefaParams;

const groupEditWithoutId: EditarTarefaParams = {
  schedule_id: "schedule",
  // @ts-expect-error edicao para mesma_conversa tambem exige id_grupo.
  metadados: {
    destino: "mesma_conversa",
    rota: { canal: "telegram", id_interface: "interface-1" },
  },
};

// @ts-expect-error metodo_pipeline exige contexto_execucao.
const pipelineWithoutContext: AgendarTarefaParams = {
  method_name: "processar",
  parametros: {},
  estrategia: "metodo_pipeline",
  execution_date: "2026-08-10T12:00:00Z",
  metadados: {
    destino: "privado",
    rota: { canal: "telegram", id_interface: "interface-1" },
  },
};

// @ts-expect-error metodo_direto nao aceita contexto_execucao.
const directWithContext: AgendarTarefaParams = {
  method_name: "processar",
  parametros: {},
  estrategia: "metodo_direto",
  metadados: route,
  execution_date: "2026-08-10T12:00:00Z",
  contexto_execucao: "contexto",
};

const withBackground: AgendarTarefaParams = {
  method_name: "processar",
  parametros: {},
  estrategia: "metodo_direto",
  metadados: route,
  execution_date: "2026-08-10T12:00:00Z",
  // @ts-expect-error background nao pertence ao contrato 0.40.
  background: true,
};

// @ts-expect-error one-shot nao aceita cron.
const ambiguousSchedule: AgendarTarefaParams = {
  method_name: "processar",
  parametros: {},
  estrategia: "metodo_direto",
  metadados: route,
  execution_date: "2026-08-10T12:00:00Z",
  cron: "0 9 * * *",
  timezone: "UTC",
};

const recipeWithMethod: AgendarReceitaParams = {
  receita: "consultar",
  execution_date: "2026-08-10T12:00:00Z",
  metadados: {
    destino: "privado",
    rota: { canal: "telegram", id_interface: "interface-1" },
  },
  // @ts-expect-error agenda_receita nao aceita method_name.
  method_name: "sentinela",
};

const editOneShot = {
  schedule_id: "schedule-1",
  execution_date: "2026-08-11T12:00:00Z",
} satisfies EditarTarefaParams;

const editCron = {
  schedule_id: "schedule-2",
  cron: "0 10 * * *",
  timezone: "UTC",
} satisfies EditarTarefaParams;

// @ts-expect-error edicao nao aceita campos one-shot e cron juntos.
const editHybrid: EditarTarefaParams = {
  schedule_id: "schedule-3",
  execution_date: "2026-08-11T12:00:00Z",
  cron: "0 10 * * *",
};

function checkDefinitionNarrowing(definition: DefinicaoTarefa): void {
  if (definition.estrategia === "receita_pipeline") {
    const text: string = definition.receita;
    // @ts-expect-error receita_pipeline nao possui metodo.
    const method: string = definition.metodo;
    void text;
    void method;
  }
}

const pending: ExecucaoTarefa = {
  schedule_id: "schedule",
  execution_id: "execution",
  scheduled_for: "2026-08-10T12:00:00+00:00",
  attempt: 0,
  idempotency_key: "key",
  estrategia: "metodo_direto",
  status: "pending",
  resultado: null,
};

// @ts-expect-error succeeded exige started_at e finished_at.
const succeededWithoutTimestamps: ExecucaoTarefa = {
  ...pending,
  status: "succeeded",
  resultado: { ok: true },
};

// @ts-expect-error failed exige erro_codigo e erro_resumo.
const failedWithoutError: ExecucaoTarefa = {
  ...pending,
  status: "failed",
  finished_at: "2026-08-10T12:00:01+00:00",
};

void direct;
void directWithoutRoute;
void directChatwoot;
void directChatwootWithoutConversation;
void pipeline;
void recipe;
void groupRecipe;
void groupRouteOnly;
void groupWithoutId;
void editOneShot;
void editCron;
void editHybrid;
void groupEdit;
void groupEditWithoutId;
void pipelineWithoutContext;
void directWithContext;
void withBackground;
void ambiguousSchedule;
void recipeWithMethod;
void checkDefinitionNarrowing;
void succeededWithoutTimestamps;
void failedWithoutError;
