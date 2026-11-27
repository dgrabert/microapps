import { assertThrows } from "@std/assert";
import { wrapperPreflight } from "./decorators.ts";
import { SchedulerMetodos } from "./scheduler.ts";

if (!Deno.env.get("MOCK")) {
  Deno.test("Scheduler real rejeita JSON inválido antes de chamar a bridge", () => {
    const scheduler = new SchedulerMetodos();

    assertThrows(() =>
      scheduler.agenda_tarefa({
        method_name: "processar",
        estrategia: "metodo_direto",
        parametros: { valor: Number.NaN },
        metadados: {
          destino: "privado",
          rota: { canal: "telegram", id_interface: "interface-1" },
        },
        execution_date: "2026-08-11T12:00:00Z",
      })
    );

    assertThrows(
      () =>
        scheduler.agenda_tarefa({
          method_name: "processar",
          estrategia: "metodo_direto",
          parametros: {},
          metadados: {
            destino: "privado",
            rota: { canal: "telegram", id_interface: "interface-1" },
          },
          execution_date: "2026-08-11T12:00:00",
        }),
      Error,
      "timezone explicito",
    );

    const sparse = new Array(2);
    sparse[1] = "valor";
    assertThrows(() =>
      scheduler.agenda_tarefa({
        method_name: "processar",
        estrategia: "metodo_direto",
        parametros: { sparse } as never,
        metadados: {
          destino: "privado",
          rota: { canal: "telegram", id_interface: "interface-1" },
        },
        execution_date: "2026-08-11T12:00:00Z",
      })
    );
  });

  Deno.test("Scheduler real valida rota, timestamps e timezone antes da bridge", () => {
    const scheduler = new SchedulerMetodos();
    const methods = scheduler as unknown as Record<
      symbol,
      (method: string, params: unknown) => void
    >;
    const preflight = methods[wrapperPreflight()].bind(scheduler);

    assertThrows(() =>
      preflight("agenda_tarefa", {
        method_name: "processar",
        estrategia: "metodo_direto",
        parametros: {},
        execution_date: "2026-08-11T12:00:00Z",
      })
    );
    assertThrows(
      () =>
        preflight("agenda_receita", {
          receita: "consultar",
          cron: "0 9 * * *",
          timezone: "UTC",
          fim: "2026-08-11T12:00:00",
          metadados: {
            destino: "privado",
            rota: { canal: "telegram", id_interface: "interface-1" },
          },
        }),
      Error,
      "timezone explicito",
    );
    assertThrows(
      () =>
        preflight("editar_tarefa", {
          schedule_id: "schedule-1",
          execution_date: "2026-08-11T12:00:00",
        }),
      Error,
      "timezone explicito",
    );
    assertThrows(() =>
      preflight("agenda_tarefa", {
        method_name: "processar",
        estrategia: "metodo_direto",
        parametros: {},
        execution_date: "2026-08-11T12:00:00Z",
        metadados: {
          destino: "privado",
          rota: { canal: "chatwoot", id_interface: "interface-1" },
        },
      })
    );
    assertThrows(() =>
      preflight("agenda_tarefa", {
        method_name: "processar",
        estrategia: "metodo_direto",
        parametros: {},
        execution_date: "2026-08-11T12:00:00Z",
        metadados: {
          destino: "privado",
          canal: "whatsapp",
          rota: { canal: "telegram", id_interface: "interface-1" },
        },
      })
    );
    assertThrows(() =>
      preflight("agenda_tarefa", {
        method_name: "processar",
        estrategia: "metodo_direto",
        parametros: {},
        execution_date: "2026-08-11T12:00:00Z",
        metadados: {
          destino: "mesma_conversa",
          rota: { canal: "telegram", id_interface: "interface-1" },
        },
      })
    );

    preflight("agenda_tarefa", {
      method_name: "processar",
      estrategia: "metodo_direto",
      parametros: {},
      execution_date: "2026-08-11T12:00:00Z",
      metadados: {
        destino: "mesma_conversa",
        id_grupo: "grupo-1",
        message_thread_id: "7",
        reply_to_message_id: "99",
        rota: {
          canal: "telegram",
          id_interface: "interface-1",
          id_grupo: "grupo-1",
          message_thread_id: 7,
          reply_to_message_id: 99,
        },
      },
    });

    const params = {
      method_name: "processar",
      estrategia: "metodo_direto",
      parametros: {},
      cron: "0 9 * * *",
      timezone: "Brazil/East",
      metadados: {
        destino: "privado",
        rota: { canal: "telegram", id_interface: "interface-1" },
      },
    };
    preflight("agenda_tarefa", params);
    assertThrows(() =>
      preflight("agenda_tarefa", {
        ...params,
        timezone: "Mars/Olympus_Mons",
      })
    );
  });
}
