import {
  assertEquals,
  assertInstanceOf,
  assertRejects,
  assertThrows,
} from "@std/assert";
import { GestorArquivos } from "./arquivos.ts";
import {
  BitrixCRM,
  CRM,
  CVCRM,
  EmailCRM,
  PiperunCRM,
  RDStationCRM,
  WebhookCRM,
} from "./crm.ts";
import { ControladorFluxo } from "./fluxo.ts";
import { FollowUp } from "./follow_up.ts";
import { InfosConta, InfosRobo, InfosUser } from "./infosUser.ts";
import {
  ChatWootInterface,
  ControladorInterface,
  Message,
  MessageContent,
  TelegramInterface,
  TemplateMessage,
  WhatsappInterface,
  WhatsappNoInterface,
} from "./interfaces.ts";
import { GPT } from "./llm.ts";
import { Logger } from "./logger.ts";
import { Conversa, type GrupoContext, type Mensagem } from "./mensagens.ts";
import { PromptNode } from "./prompt.ts";
import { MicroAppUtils } from "./utils.ts";
import { VarsUser } from "./varsUser.ts";

Deno.test("RDStationCRM usa somente fixtures explicitas", async () => {
  const crm = new RDStationCRM();
  crm._fixtures = {
    create_contact: { id: "contact" },
    create_ai_deal: { id: "deal", contact_ids: ["contact"] },
    find_contact: { id: "contact" },
    find_ai_deal: { id: "deal", contact_ids: ["contact"] },
    save_deal: { id: "deal", name: "Deal" },
    get_pipeline_by_name: { id: "pipe", name: "Vendas" },
    get_stages_by_pipeline_id: [{ id: "stage", name: "Novo", order: null }],
    get_user_by_email: { id: "user", email: "a@b.com", name: null },
    get_custom_field_by_name: { id: "field", name: "Campo", slug: null },
    list_teams: [{ id: "team", name: "Time", users: [] }],
  };

  const contact = await crm.create_contact({ id_user: "whatsapp_1" });
  const deal = await crm.create_ai_deal({
    id_user: "whatsapp_1",
    contact_id: contact.id,
    owner_id: "user",
    pipeline_id: "pipe",
    stage_id: "stage",
  });

  assertEquals(await crm.find_contact({ id_user: "whatsapp_1" }), contact);
  assertEquals(await crm.find_ai_deal({ contact_id: contact.id }), deal);
  assertEquals(
    (await crm.save_deal({
      id_contato: contact.id,
      id_deal: deal.id,
      data: { data: { name: "Deal" } },
    }))?.name,
    "Deal",
  );
  assertEquals(await crm.get_pipeline_by_name({ name: "Vendas" }), {
    id: "pipe",
    name: "Vendas",
  });
  assertEquals(await crm.get_stages_by_pipeline_id({ pipeline_id: "pipe" }), [{
    id: "stage",
    name: "Novo",
    order: null,
  }]);
  assertEquals(await crm.get_user_by_email({ email: "a@b.com" }), {
    id: "user",
    email: "a@b.com",
    name: null,
  });
  assertEquals(
    await crm.get_custom_field_by_name({ name: "Campo", entity: "deal" }),
    { id: "field", name: "Campo", slug: null },
  );
  assertEquals(await crm.list_teams(), [{
    id: "team",
    name: "Time",
    users: [],
  }]);
  await assertRejects(
    () => new RDStationCRM().find_contact({ id_user: "sem-fixture" }),
    Error,
    "Fixture",
  );
});

Deno.test("CVCRM usa DTOs de fixtures sem fabricar IDs", async () => {
  const crm = new CVCRM();
  const leadFixture = {
    idlead: 7,
    situacao: { id: 2, nome: "Novo" },
    nome: "Usuario",
    email: "usuario@exemplo.com",
    telefone: "5511999999999",
    data_cad: "2026-09-03T12:00:00+00:00",
    documento_tipo: "",
    documento: null,
    cep: null,
    endereco: null,
    numero: null,
    bairro: null,
    complemento: null,
    estado: null,
    cidade: null,
    profissao: null,
    empreendimento: [],
    tags: ["tag"],
  };
  crm._fixtures = {
    salvar_lead: undefined,
    consultar_lead: [{ telefone: "5511999999999" }, leadFixture],
    get_corretor_by_id: {
      idcorretor: 3,
      nome: "Ana",
      email: "ana@exemplo.com",
    },
    get_empreendimento_by_id: { idempreendimento: "10", nome: "Predio" },
    list_situacoes: [{ id: 2, nome: "Novo" }],
  };

  await crm.salvar_lead({
    id_usuario: "whatsapp_11999999999",
    json_body: {
      acao: "inclusao",
      nome: "Usuario",
      telefone: "11999999999",
      email: "usuario@exemplo.com",
      modulo: "gestor",
      origem: "CH",
      tags: ["tag"],
      idcorretor: 3,
      idempreendimento: 10,
      idsituacao: 2,
    },
  });

  const [, lead] = await crm.consultar_lead({
    id_usuario: "whatsapp_11999999999",
  });
  assertEquals(lead?.nome, "Usuario");
  assertEquals(
    await crm.get_corretor_by_id({ id_corretor: "3" }),
    { idcorretor: 3, nome: "Ana", email: "ana@exemplo.com" },
  );
  assertEquals(
    await crm.get_empreendimento_by_id({ id_empreendimento: "10" }),
    { idempreendimento: "10", nome: "Predio" },
  );
  assertEquals(await crm.list_situacoes(), [{ id: 2, nome: "Novo" }]);
});

Deno.test("EmailCRM pode ser instanciado em MOCK", () => {
  assertInstanceOf(new EmailCRM(), EmailCRM);
});

Deno.test("BitrixCRM pode ser instanciado em MOCK", () => {
  assertInstanceOf(new BitrixCRM(), BitrixCRM);
});

Deno.test("PiperunCRM pode ser instanciado em MOCK", () => {
  assertInstanceOf(new PiperunCRM(), PiperunCRM);
});

Deno.test("WebhookCRM pode ser instanciado em MOCK", () => {
  assertInstanceOf(new WebhookCRM(), WebhookCRM);
});

Deno.test("CRM agrega os CRMs mockados", () => {
  const crm = new CRM();
  assertEquals(crm.cvcrm, []);
  assertEquals(crm.rdstation, []);
  crm.__hydrate__([{
    id_integracao: 11,
    tipo: "cvcrm",
    identificacao: "CV principal",
    __meta__: { name: "CVCRM", ref: 101 },
  }, {
    id_integracao: 13,
    tipo: "cvcrm",
    identificacao: "CV secundário",
    __meta__: { name: "CVCRM", ref: 103 },
  }, {
    id_integracao: 12,
    tipo: "rdstation",
    identificacao: "RD principal",
    __meta__: { name: "RDStationCRM", ref: 102 },
  }]);
  assertInstanceOf(crm.cvcrm[0], CVCRM);
  assertEquals(crm.cvcrm.length, 2);
  assertEquals(crm.cvcrm[0].id_integracao, 11);
  assertEquals(crm.cvcrm[0].identificacao, "CV principal");
  assertEquals(crm.cvcrm[1].id_integracao, 13);
  assertInstanceOf(crm.rdstation[0], RDStationCRM);
});

Deno.test("CRM expoe inventario atual e falha fechado sem fixture", async () => {
  const rd = new RDStationCRM();
  for (
    const method of [
      "get_ai_deal_from_contact",
      "get_contact",
      "get_deal",
      "list_sources",
      "list_campaigns",
      "get_campaigns_by_name",
      "create_campaign",
      "list_products",
      "add_product_to_deal",
      "list_deal_custom_fields",
    ] as const
  ) {
    assertEquals(typeof rd[method], "function");
  }
  await assertRejects(() => rd.list_sources(), Error, "Fixture");
  await assertRejects(
    () => new EmailCRM().consultar_lead({ id_usuario: "usuario" }),
    Error,
    "Fixture",
  );
});

Deno.test("InfosUser mocka get, set e delete", async () => {
  const infos = new InfosUser();
  await infos.set({ chave: "nome", conteudo: "Ana" });
  assertEquals(await infos.get({ chave: "nome" }), "Ana");
  assertEquals(await infos.delete({ chave: "nome" }), true);
});

Deno.test("InfosRobo mocka get, set e delete", async () => {
  const infos = new InfosRobo();
  await infos.set({ chave: "modo", conteudo: "teste" });
  assertEquals(await infos.get({ chave: "modo" }), "teste");
  assertEquals(await infos.delete({ chave: "modo" }), true);
});

Deno.test("InfosConta mocka get, set e delete", async () => {
  const infos = new InfosConta();
  await infos.set({ chave: "plano", conteudo: "pro" });
  assertEquals(await infos.get({ chave: "plano" }), "pro");
  assertEquals(await infos.delete({ chave: "plano" }), true);
});

Deno.test("VarsUser mocka get, set, get_all e delete", async () => {
  const vars = new VarsUser();
  await vars.set({ chave: "email", conteudo: "a@b.com" });
  assertEquals(await vars.get({ chave: "email" }), "a@b.com");
  assertEquals(await vars.get_all(), { email: "a@b.com" });
  assertEquals(await vars.delete({ chave: "email" }), true);
});

Deno.test("ControladorInterface retorna valores padrao mockados", async () => {
  const controlador = new ControladorInterface();
  assertEquals(await controlador.get_interface_nome(), "generico");
  assertEquals(
    await controlador.need_template_after_one_day({ id_user: "u" }),
    false,
  );
});

Deno.test("WhatsappInterface mocka mensagens e templates", async () => {
  const whatsapp = new WhatsappInterface();
  whatsapp._sendMessageResult = undefined;
  whatsapp._sendTemplateResult = true;
  whatsapp._sendTemplateNumberResult = null;

  assertEquals(
    await whatsapp.get_id_user_from_number({
      phone_number: "(11) 99999-9999",
    }),
    "5511999999999",
  );
  assertEquals(
    await whatsapp.get_id_user_from_number({ phone_number: "+44 7911 123456" }),
    "+447911123456",
  );
  assertEquals(
    await whatsapp.get_id_user_from_number({ phone_number: "1099999999" }),
    null,
  );
  assertEquals(
    await whatsapp.get_id_user_from_number({ phone_number: "123" }),
    null,
  );
  await whatsapp.send_message({ conversa: new Conversa(), id_user: "u" });
  assertEquals(
    await whatsapp.send_template({
      template: new TemplateMessage("tpl"),
      id_user: "u",
    }),
    true,
  );
  await whatsapp.send_template_number({
    template: new TemplateMessage("tpl"),
    phone_number: "11999999999",
  });

  assertEquals(whatsapp.mensagens_enviadas.length, 1);
  assertEquals(whatsapp.templates_enviados.length, 1);
  assertEquals(whatsapp.templates_enviados_numero.length, 1);
});

Deno.test("WhatsappNoInterface reflete identidade e retorno de entrega", async () => {
  const whatsapp = new WhatsappNoInterface();
  whatsapp._sendMessageResult = { status: "sent", message_ids: ["msg-1"] };
  whatsapp._sendTemplateResult = { status: "pending", message_ids: [] };

  assertEquals(
    await whatsapp.get_id_user_from_number({ phone_number: "(11) 99999-9999" }),
    "5511999999999",
  );
  assertEquals(
    await whatsapp.get_id_user_from_number({ phone_number: "+44 7911 123456" }),
    "447911123456",
  );
  assertEquals(
    await whatsapp.send_message({ conversa: new Conversa(), id_user: "u" }),
    { status: "sent", message_ids: ["msg-1"] },
  );
  assertEquals(
    await whatsapp.send_template({
      template: new TemplateMessage("tpl"),
      id_user: "u",
    }),
    { status: "pending", message_ids: [] },
  );
  await assertRejects(
    () =>
      new WhatsappNoInterface().send_message({
        conversa: new Conversa(),
        id_user: "u",
      }),
    Error,
    "Fixture",
  );
  assertEquals(
    await whatsapp.get_id_user_from_number({ phone_number: "1099999999" }),
    null,
  );
});

Deno.test("TelegramInterface mocka mensagens", async () => {
  const telegram = new TelegramInterface();
  telegram._sendMessageNumberResult = null;
  assertEquals(
    await telegram.get_id_user_from_number({ phone_number: "11999999999" }),
    "telegram_5511999999999",
  );
  await telegram.send_message_number({
    mensagem: new Message(new MessageContent("oi")),
    phone_number: "11999999999",
  });
  assertEquals(telegram.mensagens_enviadas_numero.length, 1);
});

Deno.test("ChatWootInterface mocka atendimento, labels, notas e status", async () => {
  const chatwoot = new ChatWootInterface();
  chatwoot._sendTemplateResult = null;
  chatwoot.agents.push({
    id: 1,
    account_id: 1,
    availability_status: "online",
    auto_offline: false,
    last_presence_at: "2026-01-01T00:00:00Z",
    confirmed: true,
    email: "ana@exemplo.com",
    available_name: "Ana",
    name: "Ana",
    role: "agent",
    thumbnail: "",
  });
  chatwoot.teams.push({
    id: 1,
    name: "Vendas",
    description: "",
    allow_auto_assign: true,
    account_id: 1,
    is_member: true,
  });

  assertEquals(
    await chatwoot.get_id_user_from_number({ phone_number: "11999999999" }),
    "chatwoot_5511999999999",
  );
  assertEquals(
    await chatwoot.assign_agent({ id_user: "u", person_destination: "Ana" }),
    true,
  );
  assertEquals(
    await chatwoot.assign_agent({ id_user: "u", email: "ana@exemplo.com" }),
    true,
  );
  assertEquals(
    await chatwoot.send_to_human({ id_user: "u", person_destination: "Ana" }),
    true,
  );
  assertEquals(await chatwoot.is_atendente_online({ id_user: "u" }), true);
  assertEquals(
    await chatwoot.assign_team({ id_user: "u", team_destination: "vendas" }),
    true,
  );
  await chatwoot.add_label({ id_user: "u", label: "Prioridade Alta" });
  await chatwoot.send_private_note({ id_user: "u", content: "nota" });
  await chatwoot.send_template({
    template: new TemplateMessage("tpl"),
    id_user: "u",
  });
  await chatwoot.toggle_conversation_status({
    id_user: "u",
    status: "resolved",
  });
  await chatwoot.toggle_conversation_status({
    conversation_id: 1,
    status: "snoozed",
    snoozed_until: 1_757_506_877,
  });

  assertEquals(
    (await chatwoot.get_atendente({ conversation_id: 1 }))?.email,
    "ana@exemplo.com",
  );
  assertEquals(
    (await chatwoot.get_conversation_details({ id_user: "u" })).labels,
    ["prioridade_alta"],
  );
  assertEquals(chatwoot.notas_privadas.length, 1);
  assertEquals(chatwoot.templates_enviados.length, 1);
  assertEquals(chatwoot.conversation_info.status, "snoozed");
  assertEquals(chatwoot.conversation_info.snoozed_until, 1_757_506_877);
  assertEquals(await chatwoot.get_user_conversations({ id_user: "u" }), [
    { id: 1, inbox_id: 1, status: "snoozed", snoozed_until: 1_757_506_877 },
  ]);
  assertEquals(
    await chatwoot.get_user_conversations({ id_user: "u", statuses: ["open"] }),
    [],
  );
  await assertRejects(async () => {
    await chatwoot.add_label(
      { id_user: "u", conversation_id: 1, label: "x" } as any,
    );
  });
  await assertRejects(async () => {
    await chatwoot.toggle_conversation_status({
      id_user: "u",
      status: "open",
      snoozed_until: 1_757_506_877,
    });
  });
});

Deno.test("ControladorFluxo mocka mudanca de etapa", async () => {
  const fluxo = new ControladorFluxo();
  await fluxo.set_etapa({ nome_etapa: "Etapa 2" });
  assertEquals(await fluxo.get_etapa_atual(), {
    id: "00000000-0000-4000-8000-000000000002",
    nome: "Etapa 2",
  });
  assertEquals(
    await fluxo.get_id_etapa({ nome_etapa: "Etapa 2" }),
    "00000000-0000-4000-8000-000000000002",
  );
  assertEquals(
    await fluxo.get_nome_etapa({
      id_etapa: "00000000-0000-4000-8000-000000000002",
    }),
    "Etapa 2",
  );
  fluxo._etapa_atual = "00000000-0000-4000-8000-000000000999";
  await assertRejects(
    () => fluxo.get_etapa_atual(),
    Error,
    "A etapa atual não existe mais no fluxo.",
  );
  assertEquals(await fluxo.mudou_etapa(), true);
  assertEquals(await fluxo.mudou_etapa(), false);
});

Deno.test("FollowUp mocka contadores e flags", async () => {
  const fup = new FollowUp();
  fup._total = 1;

  assertEquals(await fup.status(), { disponivel: true, ativo: false });
  assertEquals(await fup.ativar(), { disponivel: true, ativo: true });
  assertEquals(await fup.desativar(), { disponivel: true, ativo: false });
  assertEquals(await fup.total_fups(), 1);
  assertEquals(await fup.enviou_todos(), false);
  assertEquals(await fup.agendar_proximo_fup(), true);
  await fup.fup_enviado();
  assertEquals(await fup.quantidade_fups_enviados(), 1);
  assertEquals(await fup.enviou_todos(), true);
  await fup.resetar_fup();
  assertEquals(await fup.quantidade_fups_enviados(), 0);
});

Deno.test("GestorArquivos mocka upload e URL", async () => {
  const gestor = new GestorArquivos();
  const key = await gestor.upload_arquivo_base64({
    tipo: "imagem",
    data: "abc",
    nome_arquivo: "a.png",
  });
  assertEquals(key, "mock-arquivo-1-a.png");
  assertEquals(
    await gestor.gerar_url_presigned({ arquivo: key, validade_segundos: 60 }),
    `mock://arquivo/${key}?validade=60`,
  );
});

Deno.test("Conversa mocka historico em RAM", async () => {
  const conversa = new Conversa();
  await conversa.append({
    mensagem: { origem: "robo", conteudo: { texto: "Resposta" } },
  });
  await conversa.append({
    mensagem: {
      origem: "cliente",
      conteudo: { texto: "Outra" },
      timestamp: "2026-08-27T12:00:00+00:00",
    },
  });

  assertEquals(await conversa.ids(), [123, "id_usuario", "id_canal", null]);
  conversa.idCanal = 42;
  assertEquals(await conversa.ids(), [123, "id_usuario", 42, null]);
  conversa.idCanal = null;
  assertEquals(await conversa.ids(), [123, "id_usuario", null, null]);
  const [idRobo, idUsuario] = await conversa.ids();
  assertEquals([idRobo, idUsuario], [123, "id_usuario"]);
  assertEquals(await conversa.contexto_grupo(), null);
  conversa._contextoGrupo = {
    id_grupo: "grupo_1",
    nome_grupo: "Grupo de teste",
    id_participante: "usuario_1",
    nome_participante: "Usuario Teste",
    reply_to_message_id: 10,
    message_id_trigger: 11,
    message_thread_id: "topico_1",
  } satisfies GrupoContext;
  assertEquals(await conversa.contexto_grupo(), conversa._contextoGrupo);
  assertEquals(
    await conversa.ultima_interacao({ origem: "cliente" }),
    "2026-08-27T12:00:00+00:00",
  );
  assertEquals(
    (await conversa.get_last_message({ origem: "robo" }))?.conteudo.texto,
    "Resposta",
  );
  assertEquals(
    (await conversa.pega_ultimo_bloco({ origem: "cliente" })).length,
    1,
  );
  assertEquals(await conversa.primeira_msg_do_cliente(), false);
  assertEquals(
    (await conversa.to_text({ backlog: 2 })).includes("Assistente: Resposta"),
    true,
  );
});

Deno.test("Conversa agrupa papeis e pareia tool calls como o runtime", async () => {
  const conversa = new Conversa();
  conversa._nomeRobo = "Ayla";
  conversa.mensagens = [
    { origem: "cliente", conteudo: { texto: "primeira" } },
    { origem: "cliente", conteudo: { texto: "segunda" } },
    { origem: "robo", conteudo: { texto: "Ayla responde" } },
    {
      origem: "robo",
      conteudo: {
        tool_calls: [{
          id: "call-1",
          function: { name: "buscar", arguments: '{"id": 1}' },
        }],
      },
    },
    {
      origem: "tool",
      conteudo: { texto: "resultado" },
      tool_call_id: "call-1",
    },
  ];

  assertEquals(
    await conversa.to_text({
      ignore_tools_msgs: false,
      remove_assistant_name: true,
    }),
    "Usuário: primeira\nsegunda\nAssistente: assistente responde\n" +
      "Assistente chamou função ou tool: buscar com os parametros {'id': 1} " +
      'que retornou com a seguinte resposta: "resultado"',
  );
});

Deno.test("Conversa rejeita timestamp de saida sem timezone", () => {
  const conversa = new Conversa();
  conversa.mensagens = [{
    origem: "cliente",
    conteudo: { texto: "oi" },
    timestamp: "2026-09-03T12:00:00",
  }];
  assertThrows(
    () => conversa.ultima_interacao(),
    Error,
    "timezone",
  );
});

Deno.test("Mensagem aceita null nos campos nullable do wire", () => {
  const mensagem: Mensagem = {
    origem: "cliente",
    conteudo: {
      texto: null,
      midia: null,
      audio: null,
      tool_calls: null,
    },
    spam: null,
    tipo: null,
    timestamp: null,
    modelo: null,
    id_user: null,
    tracking: null,
    tool_call_id: null,
    metadados: null,
    id_agendamento_prospeccao: null,
    estado: null,
  };
  assertEquals(mensagem.conteudo.texto, null);
});

Deno.test("PromptNode mocka arvore em RAM", async () => {
  const prompt = new PromptNode("root");
  await prompt.add_item({ item: "a\n\nb" });
  await prompt.add_item({ item: ["b", ""] });
  await prompt.remove_item({ item: "b" });
  await (await prompt.add_node({ name: "child" })).add_item({ item: "b" });
  const nested = await (await prompt.node({ name: "child" })).add_node({
    name: "nested",
  });
  assertEquals(await prompt.node({ name: "nested" }), nested);
  assertEquals(prompt.children.length, 1);

  assertEquals(await prompt.find_node({ name: "root" }), prompt);
  assertEquals((await prompt.find_node({ name: "child" }))?.items, ["b"]);
  assertEquals(
    await prompt.to_text(),
    "<root>\na\nb\n\t<child>\nb\n\t\t<nested>\n\t\t</nested>\n\t</child>\n</root>\n",
  );

  const json = await new PromptNode("flat").to_json();
  const restored = new PromptNode("empty");
  await restored.from_json({ jsonString: json });
  assertEquals(restored.name, "flat");
  const nestedJson = await prompt.to_json();
  assertThrows(
    () => new PromptNode("empty").from_json({ jsonString: nestedJson }),
    TypeError,
    "nao suporta children",
  );
});

Deno.test("GPT mocka modelo, run e votar", async () => {
  const gpt = new GPT();
  await gpt.set_modelo({ modelo: "modelo" });

  assertEquals(
    await gpt.run({ mensagens: [{ role: "user", content: "Oi" }] }),
    ["mock(modelo): Oi", "stop", []],
  );
  assertEquals(
    await gpt.votar({
      num_votos: 1,
      mensagem_sistema: "",
      mensagens_a_apurar: "",
      resposta_padrao: true,
    }),
    true,
  );
});

Deno.test("Logger mocka metodos de log", async () => {
  const logger = new Logger();
  await logger.debug({ msg: "debug" });
  await logger.info({ msg: "info" });
  await logger.warning({ msg: "warn" });
  await logger.error({ msg: "error" });
});

Deno.test("MicroAppUtils mocka utilitarios", async () => {
  const utils = new MicroAppUtils();

  assertEquals(await utils.sanitize_dict({ d: { a: "", b: " ok " } }), {
    b: " ok ",
  });
  assertEquals(await utils.sanitize({ value: 0 }), null);
  assertEquals(await utils.sanitize({ value: false }), false);
  assertEquals(await utils.sanitize({ value: [] }), null);
  assertEquals(await utils.sanitize_dict({ d: { ativo: false, vazio: 0 } }), {
    ativo: false,
  });
  assertEquals(await utils.validar_email({ email: "a@b.com" }), true);
  assertEquals(
    await utils.validar_telefone({ telefone: "11999999999" }),
    "+5511999999999",
  );
  assertEquals(
    await utils.validar_telefone({ telefone: "011999999999" }),
    "+5511999999999",
  );
  assertEquals(
    await utils.validar_telefone({ telefone: "441234567890" }),
    null,
  );
  assertEquals(
    await utils.validar_uuid({
      value: "550e8400-e29b-41d4-a716-446655440000",
    }),
    true,
  );
  assertEquals(await utils.validar_cpf({ cpf: "52998224725" }), true);
  assertEquals(await utils.validar_cnpj({ cnpj: "11222333000181" }), true);
  assertEquals(await utils.remover_acentos({ texto: "ação" }), "acao");
  assertEquals(
    await utils.truncar({ texto: "abcdef", max_chars: 5 }),
    "ab...",
  );
  assertEquals(await utils.slugify({ texto: "Ação.Teste" }), "acaoteste");
  assertEquals(
    await utils.parse_date({ texto: "2026-01-01T00:00:00Z" }),
    "2026-01-01T00:00:00+00:00",
  );
  assertEquals(
    await utils.formatar_data_br({ dt: "2026-01-01T00:00:00Z" }),
    "31/12/2025 21:00",
  );
  assertEquals(
    await utils.parse_date({ texto: "04/03/2026" }),
    "2026-03-04T00:00:00-03:00",
  );
  assertEquals(
    await utils.parse_date({ texto: "2026-03-04" }),
    "2026-03-04T00:00:00-03:00",
  );
  assertEquals(await utils.parse_date({ texto: "2026-03-04T10:00:00" }), null);
  assertEquals(await utils.parse_date({ texto: "2026-02-30" }), null);
  assertEquals((await utils.now_br()).endsWith("-03:00"), true);
  assertEquals(
    await utils.cosine_similarity({ a: [1, 0], b: [1, 0] }),
    1,
  );
});
