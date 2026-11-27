import type {
  AiFunctionSettings,
  AIParam,
  Arquivos,
  ChatWootInterface,
  ControladorFluxo,
  ControladorInterface,
  Conversa,
  CRM,
  Etapa,
  ExecutarLLMParams,
  FollowUp,
  GestorArquivos,
  GPT,
  InfosConta,
  InfosRobo,
  InfosUser,
  LivechatInterface,
  Logger,
  MicroApp,
  MicroAppUtils,
  PortalAPI,
  PromptNode,
  SchedulerMetodos,
  SeletorEtapa,
  TelegramInterface,
  ToolCallLLM,
  VarsUser,
  WhatsappInterface,
  WhatsappNoInterface,
} from "./index.ts";
import { p } from "./index.ts";

// @ts-expect-error MicroappManager não pertence à raiz pública da SDK 0.40.
import type { MicroappManager } from "./index.ts";
const removedManager = null as unknown as MicroappManager;
void removedManager;

function assertPublicMembers(app: MicroApp): void {
  const members: [
    GPT,
    VarsUser,
    InfosUser,
    InfosRobo,
    InfosConta,
    Logger,
    ControladorFluxo,
    PromptNode,
    GestorArquivos,
    Arquivos,
    Conversa,
    LivechatInterface,
    WhatsappInterface,
    WhatsappNoInterface,
    ChatWootInterface,
    TelegramInterface,
    ControladorInterface,
    SchedulerMetodos,
    FollowUp,
    CRM,
    PortalAPI,
    MicroAppUtils,
  ] = [
    app.llm,
    app.vars,
    app.infosUser,
    app.infosRobo,
    app.infosConta,
    app.logger,
    app.fluxo,
    app.prompt,
    app.gestor_arquivos,
    app.arquivos,
    app.conversa,
    app.interface_livechat,
    app.interface_whatsapp,
    app.interface_whatsapp_no,
    app.interface_chatwoot,
    app.interface_telegram,
    app.controlador_interface,
    app.metodosagendados,
    app.fup,
    app.crm,
    app.portalApi,
    app.utils,
  ];
  void members;

  // @ts-expect-error MicroappManager não é membro de MicroApp na SDK 0.40.
  app.microapp_manager;
}
void assertPublicMembers;

async function assertStageIdentity(fluxo: ControladorFluxo): Promise<void> {
  const atual: Etapa = await fluxo.get_etapa_atual();
  const porId: Etapa = await fluxo.get_etapa({ id_etapa: atual.id });
  const porNome: Etapa = await fluxo.get_etapa({ nome_etapa: atual.nome });
  const seletor: SeletorEtapa = { id_etapa: atual.id };
  const id: string = await fluxo.get_id_etapa({ nome_etapa: atual.nome });
  const nome: string = await fluxo.get_nome_etapa({ id_etapa: atual.id });
  await fluxo.set_etapa(seletor);
  await fluxo.set_etapa({ nome_etapa: atual.nome });
  const existePorId: boolean = await fluxo.etapa_existe({ id_etapa: atual.id });
  const existePorNome: boolean = await fluxo.etapa_existe({
    nome_etapa: atual.nome,
  });
  void [porId, porNome, id, nome, existePorId, existePorNome];

  // @ts-expect-error Um seletor não pode informar ID e nome simultaneamente.
  fluxo.get_etapa({ id_etapa: atual.id, nome_etapa: atual.nome });
  // @ts-expect-error Um seletor vazio não identifica etapa.
  fluxo.get_etapa({});
}
void assertStageIdentity;

const dunderSettings = {
  __description__: "Consulta dados.",
  __when_to_call__: "Quando for necessário consultar.",
  __background__: false,
} satisfies AiFunctionSettings;
const legacySettings = {
  description: "Consulta dados.",
  whenToCall: "Quando for necessário consultar.",
  background: false,
} satisfies AiFunctionSettings;
void dunderSettings;
void legacySettings;

const mixedSettings = {
  __description__: "Formato atual.",
  __when_to_call__: "Durante o teste.",
  // @ts-expect-error formatos legacy e dunder não podem ser combinados.
  description: "Formato legado.",
} satisfies AiFunctionSettings;
void mixedSettings;

const optionalBuilderParam: AIParam = p.string("Opcional.").optional();
void optionalBuilderParam;

const toolCall: ToolCallLLM = {
  id: "call_1",
  type: "function",
  function: { name: "consultar", arguments: "{}" },
};
const llmParams: ExecutarLLMParams = {
  mensagens: [{
    role: "developer",
    content: [
      { type: "text", text: "Analise a imagem." },
      { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
    ],
    tool_calls: [toolCall],
  }],
};
void llmParams;

async function assertLlmResult(app: MicroApp): Promise<void> {
  const [content, finishReason, toolCalls] = await app.llm.run({
    mensagens: [{ role: "user", content: "Olá" }],
  });
  const nullableContent: string | null = content;
  const reason: string = finishReason;
  const calls: ToolCallLLM[] = toolCalls;
  void nullableContent;
  void reason;
  void calls;
}
void assertLlmResult;
