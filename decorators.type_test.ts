import {
  aiFunction,
  type AiFunctionResult,
  type Mensagem,
  MicroApp,
  moderator,
  type ModeratorResult,
  type PipelineResult,
  postprocessing,
  preprocessing,
} from "./index.ts";

class ValidDecorators extends MicroApp {
  @preprocessing({ tier: 0 })
  pre(): PipelineResult {
    return [false, "continue"];
  }

  @postprocessing({ tier: 0 })
  post(): Promise<PipelineResult> {
    const message: Mensagem = {
      origem: "robo",
      conteudo: { texto: "adicionado" },
    };
    return Promise.resolve([true, ["texto", message]]);
  }

  @moderator()
  moderate(_params: { model_responses: Mensagem[] }): ModeratorResult {
    return true;
  }

  @aiFunction(() => ({
    __description__: "Executa uma ação.",
    __when_to_call__: "Quando a ação for necessária.",
  }))
  tool(_params: { id: string }): Promise<AiFunctionResult> {
    return Promise.resolve([false, "ação concluída"]);
  }
}
void ValidDecorators;

class InvalidDecorators extends MicroApp {
  // @ts-expect-error preprocessing não aceita número.
  @preprocessing({ tier: 0 })
  invalidPre(): number {
    return 1;
  }

  // @ts-expect-error postprocessing não aceita objeto arbitrário.
  @postprocessing({ tier: 0 })
  invalidPost(): { ok: boolean } {
    return { ok: true };
  }

  // @ts-expect-error moderator aceita somente boolean ou string.
  @moderator()
  invalidModerator(_params: { model_responses: Mensagem[] }): object {
    return {};
  }

  // @ts-expect-error AI Function não aceita objeto arbitrário.
  @aiFunction(() => ({
    __description__: "Executa uma ação inválida.",
    __when_to_call__: "Durante o teste de tipos.",
  }))
  invalidTool(_params: object): object {
    return {};
  }
}
void InvalidDecorators;
