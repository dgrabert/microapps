import type { ApiRequest } from "./api.ts";
import { api } from "./decorators.ts";
import { FollowUp } from "./follow_up.ts";
import { VarsUser } from "./varsUser.ts";
import { PortalAPI } from "./portalApi.ts";
import type {
  BancoConhecimento,
  BillingRegistro,
  Campanha,
  Canal,
  FonteDados,
  Integracao,
  JsonPatchOperation,
  MensagemHistorico,
  MicroappApiPublicada,
  MicroappSchemaResumo,
  PortalFailure,
  PublicarMicroappParams,
  Robo,
  SdkCandidata,
  StatusTesteIsolado,
  ValidacaoMicroapp,
  ValidarMicroappParams,
} from "./portalApi.ts";

const portal = new PortalAPI();
const inicio = "2026-09-01T00:00:00-03:00";
const fim = "2026-09-02T00:00:00-03:00";

const falha: PortalFailure = {
  ok: false,
  erro: {
    codigo: "campo_invalido",
    mensagem: "Campo invalido.",
    recuperavel: false,
    campo: "nome",
  },
};
const falhaComDica: PortalFailure = {
  ok: false,
  erro: {
    codigo: "campo_invalido",
    mensagem: "Campo invalido.",
    recuperavel: false,
    // @ts-expect-error dica nao pertence ao envelope PortalAPI.
    dica: "Nao deve existir.",
  },
};
void falha;
void falhaComDica;

// @ts-expect-error o status publico usa somente os tres estados canonicos.
const statusTesteIsoladoInvalido: StatusTesteIsolado = "SUCESSO";
void statusTesteIsoladoInvalido;

const mensagemHistoricoTexto: MensagemHistorico = {
  conteudo: { texto: "Olá" },
  origem: "cliente",
  tipo: "padrao",
  timestamp: inicio,
};
const mensagemHistoricoSemTexto: MensagemHistorico = {
  conteudo: { texto: null },
  origem: "robo",
  tipo: "padrao",
  timestamp: fim,
};
const mensagemHistoricoSemTimestamp: MensagemHistorico = {
  conteudo: {},
  origem: "cliente",
  tipo: "padrao",
  // @ts-expect-error o histórico canônico sempre inclui timestamp com timezone.
  timestamp: undefined,
};
const mensagemHistoricoTextoEstruturado: MensagemHistorico = {
  // @ts-expect-error texto do histórico é somente string ou null.
  conteudo: { texto: { etapa: "teste" } },
  origem: "cliente",
  tipo: "padrao",
  timestamp: inicio,
};
void mensagemHistoricoTexto;
void mensagemHistoricoSemTexto;
void mensagemHistoricoSemTimestamp;
void mensagemHistoricoTextoEstruturado;

const robo: Robo = {
  id: 42,
  id_conta: 7,
  ativo: false,
  nome: "Assistente",
  personalidade: "Atendimento",
  identificacao: null,
  criado_em: inicio,
  atualizado_em: null,
  conta: null,
  fluxo: {
    id: 3,
    id_robo: 42,
    configuracoes: {},
    etapas: [],
    ids_integracoes: null,
    atualizado_em: inicio,
  },
};
// @ts-expect-error o DTO canonico nao usa PascalCase.
robo.Id;

const patch: JsonPatchOperation[] = [
  { op: "add", path: "/Etapas/0", value: { nome: "Inicial" } },
  { op: "replace", path: "/Configuracoes/modelo", value: "gpt" },
  { op: "remove", path: "/IdsIntegracoes/0" },
];
// @ts-expect-error add exige value.
const patchAddSemValor: JsonPatchOperation = { op: "add", path: "/Etapas/0" };
// @ts-expect-error remove nao aceita value.
const patchRemoveComValor: JsonPatchOperation = {
  op: "remove",
  path: "/Etapas/0",
  value: null,
};
void patch;
void patchAddSemValor;
void patchRemoveComValor;

const canalWhatsapp: Canal = {
  id: "canal-1",
  tipo: "whatsapp",
  id_robo: null,
  identificacao: null,
  id_telefone: "001234",
  id_conta_empresarial: null,
  identificadores_administradores: null,
  criado_em: inicio,
  ativo: true,
};
// @ts-expect-error segredos nunca integram DTO de canal.
canalWhatsapp.token;

const campanha: Campanha = {
  id: 9,
  nome: "Campanha",
  nome_template: null,
  texto: "Ola",
  id_interface: "canal-1",
  id_interface_whatsapp: "canal-1",
  id_interface_chatwoot: null,
  ativo: true,
  forcar_followup_sem_resposta: false,
  hora_inicio: 8,
  hora_fim: 18,
  mensagens_por_hora: 20,
  dias_semana: [0, 2, 4],
  telefones: ["005511999999999"],
  telefones_invalidos: [],
  componentes: {},
  enviados: [],
  metadados: {},
  criado_em: inicio,
  id_inbox_chatwoot: null,
};
// @ts-expect-error telefones nao e string serializada.
campanha.telefones = "005511999999999";

const integracao: Integracao = {
  id: 2,
  tipo: "webhook",
  identificacao: "CRM",
  configuracoes: { url: "https://example.test/hook" },
};
// @ts-expect-error criado_em nao existe no DTO canonico de integracao.
integracao.criado_em;

const fonte: FonteDados = {
  id: 4,
  nome: "Site",
  tipo: "dadoswebsite",
  dados_integracao: { urls: ["https://example.test"] },
  ids_banco_conhecimentos: [1],
  id_conta: 7,
  tempo_processamento: "semanal",
  ultimo_processamento: null,
  processando: false,
};
void fonte;

const banco: BancoConhecimento = {
  id: 1,
  nome: "Documentos",
  descricao: null,
  tipo: null,
  quantidade_conhecimentos: 0,
};
// @ts-expect-error criado_em nao existe no DTO canonico de conhecimento.
banco.criado_em;

const schema: MicroappSchemaResumo = {
  name: "Aplicacao",
  description: "Schema semantico.",
  params: [
    { name: "obrigatorio", type: "string", description: "Sem default." },
    { name: "ativo", type: "boolean", description: "Flag.", default: false },
  ],
};

const sdkCandidate = {
  version: "0.40.0",
  tree_sha256: "d".repeat(64),
} satisfies SdkCandidata;
// @ts-expect-error tree_sha256 e obrigatorio no marcador candidato.
const sdkCandidateSemTree: SdkCandidata = { version: "0.40.0" };
const sdkCandidateComCampoExtra: SdkCandidata = {
  ...sdkCandidate,
  // @ts-expect-error o marcador candidato aceita somente a identidade aprovada.
  mode: 1,
};
void sdkCandidateSemTree;
void sdkCandidateComCampoExtra;

const validacaoBase = {
  id: null,
  versao: 0 as const,
  version: 0 as const,
  checksum: "a".repeat(64),
  project_id: "12345678-1234-5678-1234-567812345678",
  revision: "b".repeat(40),
  revision_type: "git" as const,
  lock_version: null,
  publication_id: "22345678-1234-5678-1234-567812345678",
  validation_id: "32345678-1234-5678-1234-567812345678",
  replayed: false,
  no_op: false as const,
  schema,
  apis: [{
    path: "/relatorio",
    methods: ["GET" as const],
    auth: "public" as const,
    url_template:
      "https://api.example/robo/{id_robo}/microapp/{id_microapp}/api/relatorio",
  }],
  executavel: false as const,
  url_template: "https://api.example/robo/{id_robo}/microapp/{id_microapp}/api",
  motivo: "Valide e publique o microapp antes de executa-lo.",
};

const validacaoValida: ValidacaoMicroapp = {
  ...validacaoBase,
  valido: true,
  sdk: "0.40.0",
};
const validacaoIncompleta: ValidacaoMicroapp = {
  ...validacaoBase,
  valido: false,
  sdk: null,
  erro: "A versao da SDK nao foi identificada.",
  recuperavel: false,
};
const validacaoFalha: ValidacaoMicroapp = {
  valido: false,
  erro: "ZIP invalido.",
  recuperavel: false,
};
const validacaoValidaSemSdk: ValidacaoMicroapp = {
  ...validacaoBase,
  valido: true,
  // @ts-expect-error uma validacao completa valida exige sdk identificada.
  sdk: null,
};
void validacaoValidaSemSdk;
// @ts-expect-error revisao pertence ao envelope, nao ao schema semantico.
schema.revision;

async function projectionAndResultTests(): Promise<void> {
  const listaRobos = await portal.robos.listar({ campos: ["id", "ativo"] });
  if (listaRobos.ok) {
    const id: number = listaRobos.dados[0].id;
    // @ts-expect-error a projecao nao inclui nome.
    listaRobos.dados[0].nome;
    void id;
  }
  const roboUnico = await portal.robos.listar({
    id_robo: 42,
    campos: ["nome"],
  });
  if (roboUnico.ok) {
    const nome: string = roboUnico.dados.nome;
    // @ts-expect-error busca por ID nao retorna lista.
    roboUnico.dados[0];
    // @ts-expect-error a projecao nao inclui id.
    roboUnico.dados.id;
    void nome;
  }

  const canais = await portal.canais.listar({
    tipo: "chatwoot",
    campos: ["id", "endereco"],
  });
  if (canais.ok) {
    const endereco: string | null = canais.dados[0].endereco;
    // @ts-expect-error projecao de Chatwoot nao inclui id_telefone.
    canais.dados[0].id_telefone;
    void endereco;
  }
  const canal = await portal.canais.listar({
    id_canal: "canal-1",
    tipo: "whatsapp_no",
  });
  if (canal.ok) {
    const status = canal.dados.status_conexao;
    // @ts-expect-error busca por ID nao retorna lista.
    canal.dados[0];
    void status;
  }
  const statusChatwoot = await portal.canais.status({
    tipo: "chatwoot",
    id_canal: "canal-1",
  });
  if (statusChatwoot.ok) {
    if (statusChatwoot.dados.status_consulta === "conhecido") {
      const status: "conectado" | "desconectado" | "conectando" =
        statusChatwoot.dados.status_conexao;
      void status;
    }
    // @ts-expect-error identificador_proprietario existe somente em whatsapp_no.
    statusChatwoot.dados.identificador_proprietario;
  }
  const qrWhatsappNo = await portal.canais.qr({
    tipo: "whatsapp_no",
    id_canal: "canal-1",
  });
  if (qrWhatsappNo.ok) {
    const contador: number = qrWhatsappNo.dados.contador;
    void contador;
  }
  const qrChatwoot = await portal.canais.qr({
    tipo: "chatwoot",
    id_canal: "canal-1",
  });
  if (qrChatwoot.ok) {
    // @ts-expect-error QR Chatwoot nao possui contador.
    qrChatwoot.dados.contador;
  }
  const deleteWhatsappNo = await portal.canais.deletar({
    tipo: "whatsapp_no",
    id_canal: "canal-1",
  });
  if (deleteWhatsappNo.ok) {
    const status: "concluido" | "pendente" =
      deleteWhatsappNo.dados.status_exclusao;
    void status;
  }
  const deleteTelegram = await portal.canais.deletar({
    tipo: "telegram",
    id_canal: "canal-1",
  });
  if (deleteTelegram.ok) {
    const deletado: true = deleteTelegram.dados.deletado;
    // @ts-expect-error delete comum nao possui estado de cleanup do provedor.
    deleteTelegram.dados.status_exclusao;
    void deletado;
  }

  const conversas = await portal.conversas.listar({
    campos: ["id_usuario", "ultima_interacao"],
  });
  if (conversas.ok) {
    const total: number = conversas.dados.paginacao.total;
    const usuario: string = conversas.dados.itens[0].id_usuario;
    // @ts-expect-error a projecao nao inclui identificacao_robo.
    conversas.dados.itens[0].identificacao_robo;
    void total;
    void usuario;
  }
  const conversa = await portal.conversas.listar({
    id_robo: 42,
    id_usuario: "usuario-1",
    campos: ["nome", "status_conversa"],
  });
  if (conversa.ok) {
    const nome: string = conversa.dados.nome;
    // @ts-expect-error detalhe projetado nao inclui id_usuario.
    conversa.dados.id_usuario;
    void nome;
  }
  const contagem = await portal.conversas.listar({ apenas_contagem: true });
  if (contagem.ok) {
    const total: number = contagem.dados.total;
    // @ts-expect-error contagem nao possui itens.
    contagem.dados.itens;
    void total;
  }

  const campanhas = await portal.campanhas.listar({
    campos: ["id", "telefones"],
  });
  if (campanhas.ok) {
    const telefones: string[] = campanhas.dados[0].telefones;
    // @ts-expect-error a projecao nao inclui nome.
    campanhas.dados[0].nome;
    void telefones;
  }
  const campanhaUnica = await portal.campanhas.listar({
    id_campanha: 9,
    id_interface: "canal-1",
  });
  if (campanhaUnica.ok) {
    const id: number = campanhaUnica.dados.id;
    void id;
  }

  const fontes = await portal.fontes_dados.listar({
    campos: ["id", "processando"],
  });
  if (fontes.ok) {
    const processando: boolean = fontes.dados[0].processando;
    // @ts-expect-error a projecao nao inclui nome.
    fontes.dados[0].nome;
    void processando;
  }
  const microapp = await portal.microapps.listar({
    id_microapp: 100001,
    incluir_artefato: true,
    campos: ["fonte", "artefato"],
  });
  if (microapp.ok && microapp.dados.fonte === "zip") {
    const owner: number = microapp.dados.artefato.owner_account_id;
    void owner;
  }

  const historico = await portal.conversas.historico({
    id_robo: 42,
    id_usuario: "usuario-1",
  });
  if (historico.ok) {
    const mensagens = historico.dados.mensagens;
    const tracking = historico.dados.tracking_mensagens;
    void mensagens;
    void tracking;
  }
  const semTracking = await portal.conversas.historico({
    id_robo: 42,
    id_usuario: "usuario-1",
    incluir_tracking: false,
  });
  if (semTracking.ok) {
    const mensagens = semTracking.dados.mensagens;
    // @ts-expect-error tracking nao e retornado quando desativado.
    semTracking.dados.tracking;
    void mensagens;
  }
  const apenasTracking = await portal.conversas.historico({
    id_robo: 42,
    id_usuario: "usuario-1",
    incluir_tracking: false,
    apenas_tracking: true,
  });
  if (apenasTracking.ok) {
    const total: number = apenasTracking.dados.total_mensagens;
    const tracking = apenasTracking.dados.tracking;
    // @ts-expect-error apenas_tracking nao retorna mensagens.
    apenasTracking.dados.mensagens.length;
    void total;
    void tracking;
  }

  const informacoes = await portal.conversas.informacoes({
    id_robo: 42,
    id_usuario: "usuario-1",
    acao: "atualizar",
    vars: { nome: "Usuario" },
  });
  if (informacoes.ok) {
    const vars: Record<string, string> = informacoes.dados.vars_user;
    // @ts-expect-error infos_user nao foi atualizado nessa chamada.
    informacoes.dados.infos_user;
    void vars;
  }

  const billing = await portal.billing.por_dimensao({
    data_inicio: inicio,
    data_fim: fim,
    dimensoes: ["id_robo", "canal"],
  });
  if (billing.ok) {
    const idRobo: number | null = billing.dados.itens[0].id_robo;
    const nomeRobo: string | null = billing.dados.itens[0].nome_robo;
    const canal: string | null = billing.dados.itens[0].canal;
    // @ts-expect-error modelo nao foi solicitado como dimensao.
    billing.dados.itens[0].modelo;
    void idRobo;
    void nomeRobo;
    void canal;
  }
  const serie = await portal.billing.serie_temporal({
    data_inicio: inicio,
    data_fim: fim,
    quebrar_por: "tipo_uso",
  });
  if (serie.ok) {
    const tipoUso: string | null = serie.dados.pontos[0].tipo_uso;
    void tipoUso;
  }

  const totalDashboard = await portal.dashboard.consultar({
    metrica: "conversas_total",
    data_inicio: inicio,
    data_fim: fim,
  });
  if (totalDashboard.ok) {
    const total: number = totalDashboard.dados.total;
    // @ts-expect-error total nao retorna uma serie.
    totalDashboard.dados[0];
    void total;
  }
  const diasDashboard = await portal.dashboard.consultar({
    metrica: "conversas_por_dia",
    data_inicio: inicio,
    data_fim: fim,
  });
  if (diasDashboard.ok) {
    const data: string = diasDashboard.dados[0].data;
    const total: number = diasDashboard.dados[0].total_conversas;
    void data;
    void total;
  }
  const campanhaDashboard = await portal.dashboard.consultar({
    metrica: "campanha_por_etapa",
    data_inicio: inicio,
    data_fim: fim,
    id_campanha: 9,
  });
  if (campanhaDashboard.ok) {
    const etapa: string = campanhaDashboard.dados[0].etapa;
    void etapa;
  }
}

async function methodContractTests(): Promise<void> {
  const vars = new VarsUser();
  const followUp = new FollowUp();
  vars.set({ chave: "nome", conteudo: "Usuario", expected_ausente: true });
  vars.update({
    update_dict: { nome: "Outro" },
    expected_conteudos: { nome: "Usuario" },
  });
  vars.delete({ chave: ["nome"], expected_conteudo: { nome: "Outro" } });
  followUp.status();
  followUp.ativar();
  followUp.desativar();

  portal.infos_user.get({ chave: "estado" });
  portal.infos_user.get_all();
  portal.infos_user.get_all_keys();
  portal.vars_user.set({
    chave: "nome",
    conteudo: "Usuario",
    id_robo: 42,
    id_usuario: "usuario-1",
    expected_ausente: true,
  });
  portal.vars_user.update({ valores: { nome: "Outro" } });
  portal.vars_user.delete({ chave: ["nome"] });
  portal.vars_user.del_all();
  portal.infos_robo.update({ valores: { configuracao: true } });
  portal.infos_conta.delete({ chave: ["temporario"] });
  portal.follow_up.status();
  portal.follow_up.ativar();
  portal.follow_up.desativar();

  portal.robos.criar({ nome: "Assistente", personalidade: "Atendimento" });
  portal.robos.editar({
    id_robo: 42,
    atualizado_em: inicio,
    ativo: false,
  });
  portal.robos.deletar({ id_robo: 42, confirmar_acao: true });
  portal.robos.fluxo_buscar({ id_robo: 42 });
  portal.robos.fluxo_criar({ id_robo: 42, configuracoes: {}, etapas: [] });
  portal.robos.fluxo_atualizar({
    id_robo: 42,
    atualizado_em: inicio,
    patch_ops: patch,
  });

  portal.canais.criar({
    tipo: "whatsapp",
    id_telefone: "123",
    business_account_id: "456",
    token: "entrada-secreta",
  });
  portal.canais.criar({ tipo: "whatsapp_no", id_robo: 42 });
  portal.canais.criar({
    tipo: "chatwoot",
    endpoint: "https://chatwoot.example",
    account_id: "001",
    bot_account_token: "entrada-secreta",
    user_account_token: "entrada-secreta",
  });
  portal.canais.criar({ tipo: "telegram", token: "entrada-secreta" });
  portal.canais.criar({ tipo: "livechat", identificadores_adm: "admin" });
  portal.canais.editar({
    tipo: "whatsapp_no",
    id_canal: "canal-1",
    id_robo: null,
  });
  portal.canais.enviar_template({
    id_canal: "canal-1",
    id_usuario: "usuario-1",
    nome_template: "boas_vindas",
  });
  portal.canais.deletar({ tipo: "telegram", id_canal: "canal-1" });
  portal.canais.status({ tipo: "chatwoot", id_canal: "canal-1" });
  portal.canais.qr({ tipo: "whatsapp_no", id_canal: "canal-1" });
  portal.canais.desconectar({ tipo: "whatsapp_no", id_canal: "canal-1" });

  portal.conversas.informacoes({
    id_robo: 42,
    id_usuario: "usuario-1",
    acao: "ler",
  });
  portal.conversas.exportar_csv({
    id_robo: 42,
    filtros: { data_inicio: inicio, data_fim: fim, tipo_conversa: "grupo" },
  });

  portal.campanhas.criar({
    id_interface: "canal-1",
    nome: "Campanha",
    hora_inicio: 8,
    hora_fim: 18,
    mensagens_por_hora: 20,
    dias_semana: [0, 2, 4],
    telefones: ["005511999999999"],
  });
  portal.campanhas.editar({
    id_interface: "canal-1",
    id_campanha: 9,
    telefones: ["005511999999999"],
    dias_semana: [1, 3],
  });
  portal.campanhas.deletar({ id_interface: "canal-1", id_campanha: 9 });
  portal.campanhas.templates({ id_interface: "canal-1" });

  portal.integracoes.listar();
  portal.integracoes.criar({
    tipo: "webhook",
    identificacao: "CRM",
    configuracoes: { url: "https://example.test/hook" },
  });
  portal.integracoes.editar({ id_integracao: 2, identificacao: "CRM 2" });
  portal.integracoes.deletar({ id_integracao: 2 });

  portal.fontes_dados.criar({
    nome: "Site",
    tipo: "dadoswebsite",
    dados_integracao: { urls: ["https://example.test"] },
    ids_banco_conhecimentos: [1],
  });
  portal.fontes_dados.editar({ id_fonte: 4, tempo_processamento: "diario" });
  portal.fontes_dados.deletar({ id_fonte: 4 });
  portal.fontes_dados.processar({ id_fonte: 4 });

  portal.banco_conhecimentos.listar();
  portal.banco_conhecimentos.criar({ nome: "Documentos" });
  portal.banco_conhecimentos.editar({ id_banco: 1, descricao: "Publico" });
  portal.banco_conhecimentos.deletar({ id_banco: 1 });
  portal.banco_conhecimentos.pesquisar({
    query: "contrato",
    ids_bancos: [1],
    limite: 5,
  });

  portal.microapps.listar();
  portal.microapps.criar({
    nome: "Aplicacao",
    url: "https://git.example/app.git",
    branch: "main",
    entrypoint: "main.ts",
  });
  portal.microapps.editar({ id_microapp: 100001, branch: "stable" });
  portal.microapps.deletar({ id_microapp: 100001, confirmar_acao: true });
  portal.microapps.executar({
    id_microapp: 100001,
    metodo: "gerar_relatorio",
    parametros: { formato: "resumo" },
  });
  portal.microapps.executar_async({
    id_microapp: 100001,
    metodo: "gerar_relatorio",
    parametros: {},
  });
  portal.microapps.chamar_api({
    id_microapp: 100001,
    path: "/relatorio",
    metodo_http: "POST",
    body: { periodo: "hoje" },
  });
  const testeIsolado = await portal.microapps.testar_isolado({
    validation_id: "12345678-1234-5678-1234-567812345678",
    execucao: {
      interface: "ai_function",
      alvo: "consultar",
      entrada: { id: 1 },
      capacidades: [],
      fixtures: { Constructor: { params: {} } },
      timeout_ms: 30_000,
    },
  });
  if (testeIsolado.ok) {
    const validationId: string = testeIsolado.dados.validation_id;
    const execucaoHash: string = testeIsolado.dados.execucao_hash;
    const status: "PASS" | "FAIL" | "INCOMPLETE" = testeIsolado.dados.status;
    const infrastructureStatus: "PASS" | "INCOMPLETE" =
      testeIsolado.dados.infrastructure_status;
    const diagnostico: unknown = testeIsolado.dados.diagnostico;
    const evidencia: Readonly<Record<string, unknown>> =
      testeIsolado.dados.evidencia;
    void validationId;
    void execucaoHash;
    void status;
    void infrastructureStatus;
    void diagnostico;
    void evidencia;
  }
  portal.microapps.capacidades();

  portal.billing.saldo();
  portal.billing.saldo({ id_conta: 7 });
  portal.billing.resumo({ data_inicio: inicio, data_fim: fim });
  portal.billing.serie_temporal({ data_inicio: inicio, data_fim: fim });
  const registros = await portal.billing.registros({
    data_inicio: inicio,
    data_fim: fim,
  });
  if (registros.ok) {
    const registro: BillingRegistro = registros.dados.itens[0];
    // @ts-expect-error registro individual nao possui contador agregado.
    registro.registros;
  }
  portal.billing.ranking_contas({ data_inicio: inicio, data_fim: fim });
  portal.billing.capacidades();
  portal.billing.adicionar_creditos({ id_conta: 7, valor: "10.5" });

  for (
    const validacao of [
      validacaoValida,
      validacaoIncompleta,
      validacaoFalha,
    ]
  ) {
    if ("validation_id" in validacao) {
      const validationId: string = validacao.validation_id;
      const sdk: string | null = validacao.sdk;
      const candidate: SdkCandidata | undefined = validacao.sdk_candidate;
      void validationId;
      void sdk;
      void candidate;
    } else {
      // @ts-expect-error falha minima nao inventa validation_id.
      validacao.validation_id;
    }
  }

  portal.microapps.validar(
    {
      nome: "Aplicacao de exemplo",
      entrypoint: "main.ts",
      zip_base64: "UEsDBAoAAAAA",
      idempotency_key: "validar-1",
      project_id: "12345678-1234-5678-1234-567812345678",
      revision: "a".repeat(40),
      revision_type: "git",
      artifact_sha256: "b".repeat(64),
      publico: true,
    } satisfies ValidarMicroappParams,
  );
  portal.microapps.validar(
    {
      validation_id: "12345678-1234-5678-1234-567812345678",
    } satisfies ValidarMicroappParams,
  );
  portal.microapps.validar(
    {
      nome: "Aplicacao existente",
      entrypoint: "main.ts",
      zip_base64: "UEsDBAoAAAAA",
      id_microapp: 100001,
    } satisfies ValidarMicroappParams,
  );
  portal.microapps.publicar(
    {
      nome: "Aplicacao de exemplo",
      entrypoint: "main.ts",
      zip_base64: "UEsDBAoAAAAA",
      idempotency_key: "publicar-create-1",
      publico: false,
    } satisfies PublicarMicroappParams,
  );
  portal.microapps.publicar(
    {
      validation_id: "12345678-1234-5678-1234-567812345678",
      idempotency_key: "publicar-global-1",
      publico: true,
      confirmar_acao: true,
    } satisfies PublicarMicroappParams,
  );
  portal.microapps.publicar(
    {
      validation_id: "12345678-1234-5678-1234-567812345678",
      idempotency_key: "publicar-update-1",
      id_microapp: 100001,
      expected_lock_version: 3,
    } satisfies PublicarMicroappParams,
  );
  const publicacaoCandidata = await portal.microapps.publicar({
    validation_id: "12345678-1234-5678-1234-567812345678",
    idempotency_key: "publicar-candidata-1",
  });
  if (
    publicacaoCandidata.ok &&
    !("confirmacao_necessaria" in publicacaoCandidata.dados)
  ) {
    const candidate: SdkCandidata | undefined =
      publicacaoCandidata.dados.sdk_candidate;
    void candidate;
  }

  // @ts-expect-error alvo explicito de usuario exige robo e usuario juntos.
  portal.vars_user.get({ chave: "nome", id_robo: 42 });
  // @ts-expect-error follow-up explicito exige robo e usuario juntos.
  portal.follow_up.status({ id_usuario: "usuario-1" });
  // @ts-expect-error VarsUser aceita somente string.
  portal.vars_user.set({ chave: "quantidade", conteudo: 1 });
  // @ts-expect-error adapter PortalAPI usa valores, nao o alias HTTP update_dict.
  portal.vars_user.update({ update_dict: { nome: "Outro" } });
  // @ts-expect-error editar robo exige o timestamp atomico.
  portal.robos.editar({ id_robo: 42, nome: "Novo" });
  // @ts-expect-error atualizar fluxo exige o timestamp atomico.
  portal.robos.fluxo_atualizar({ id_robo: 42, patch_ops: [] });
  // @ts-expect-error ativo e booleano no contrato canonico.
  portal.robos.editar({ id_robo: 42, atualizado_em: inicio, ativo: 1 });
  // @ts-expect-error configuracao de Chatwoot nao pertence ao Telegram.
  portal.canais.criar({ tipo: "telegram", endpoint: "https://example.test" });
  // @ts-expect-error desconexao programatica existe somente para whatsapp_no.
  portal.canais.desconectar({ tipo: "chatwoot", id_canal: "canal-1" });
  portal.campanhas.criar({
    id_interface: "canal-1",
    nome: "Campanha",
    hora_inicio: 8,
    hora_fim: 18,
    mensagens_por_hora: 20,
    // @ts-expect-error dias_semana e uma lista de inteiros.
    dias_semana: "0,2,4",
  });
  // @ts-expect-error integracoes.listar nao inventa projecao campos.
  portal.integracoes.listar({ campos: ["id"] });
  // @ts-expect-error bancos.listar nao inventa projecao campos.
  portal.banco_conhecimentos.listar({ campos: ["id"] });
  // @ts-expect-error campanha exige id_campanha no dashboard.
  portal.dashboard.consultar({
    metrica: "campanha_total",
    data_inicio: inicio,
    data_fim: fim,
  });
  // @ts-expect-error capacidades nao recebe argumentos.
  portal.microapps.capacidades({});
  // @ts-expect-error teste isolado exige validation_id.
  portal.microapps.testar_isolado({ execucao: {} as never });
  // @ts-expect-error teste isolado exige execucao.
  portal.microapps.testar_isolado({
    validation_id: "12345678-1234-5678-1234-567812345678",
  });
  portal.microapps.testar_isolado({
    // @ts-expect-error validation_id deve ser string.
    validation_id: 123,
    execucao: {
      interface: "ai_function",
      alvo: "consultar",
      entrada: {},
      capacidades: [],
      fixtures: {},
      timeout_ms: 30_000,
    },
  });
  portal.microapps.testar_isolado({
    validation_id: "12345678-1234-5678-1234-567812345678",
    execucao: {
      interface: "ai_function",
      alvo: "consultar",
      entrada: {},
      capacidades: [],
      fixtures: {},
      timeout_ms: 30_000,
    },
    // @ts-expect-error campos desconhecidos nao pertencem ao DTO.
    artifact_path: "/tmp/artefato.zip",
  });
  // @ts-expect-error conversas.enviar nao pertence a PortalAPI 0.40.
  portal.conversas.enviar({});
  // @ts-expect-error OAuth RD Station nao pertence a PortalAPI programatica.
  portal.integracoes.autenticar_rdstation({ id_integracao: 1, code: "codigo" });
  // @ts-expect-error envio livre permanece apenas nos wrappers contextuais.
  portal.canais.enviar_mensagem({});
  // @ts-expect-error validar exige exatamente zip_base64 ou validation_id.
  portal.microapps.validar({ nome: "App", entrypoint: "main.ts" });
  // @ts-expect-error validar nao aceita ZIP e validation_id juntos.
  portal.microapps.validar({
    nome: "App",
    entrypoint: "main.ts",
    zip_base64: "UEsDBAoAAAAA",
    validation_id: "12345678-1234-5678-1234-567812345678",
  });
  // @ts-expect-error revision exige revision_type.
  portal.microapps.validar({
    nome: "App",
    entrypoint: "main.ts",
    zip_base64: "UEsDBAoAAAAA",
    revision: "a".repeat(40),
  });
  // @ts-expect-error publicar exige idempotency_key.
  portal.microapps.publicar({
    nome: "App",
    entrypoint: "main.ts",
    zip_base64: "UEsDBAoAAAAA",
  });
  // @ts-expect-error publicar exige uma fonte ZIP ou validation_id.
  portal.microapps.publicar({ idempotency_key: "publicar-sem-fonte-1" });
  // @ts-expect-error update exige expected_lock_version.
  portal.microapps.publicar({
    validation_id: "12345678-1234-5678-1234-567812345678",
    idempotency_key: "publicar-update-2",
    id_microapp: 100001,
  });
  // @ts-expect-error create nao aceita expected_lock_version.
  portal.microapps.publicar({
    nome: "App",
    entrypoint: "main.ts",
    zip_base64: "UEsDBAoAAAAA",
    idempotency_key: "publicar-create-2",
    expected_lock_version: 1,
  });
  // @ts-expect-error update nao pode alterar visibilidade.
  portal.microapps.publicar({
    validation_id: "12345678-1234-5678-1234-567812345678",
    idempotency_key: "publicar-update-3",
    id_microapp: 100001,
    expected_lock_version: 3,
    publico: true,
  });
  // @ts-expect-error Auth Portal permanece indisponivel/fail-closed.
  api({ path: "/privada", methods: ["GET"], auth: "portal" });
  // @ts-expect-error methods explicitos sao obrigatorios.
  api({ path: "/sem-metodos" });

  const request = null as unknown as ApiRequest;
  // @ts-expect-error identidade Portal nao existe em ApiRequest na 0.40.
  request.portal;

  const apiPortal: MicroappApiPublicada = {
    path: "/privada",
    methods: ["GET"],
    // @ts-expect-error publicacao nao anuncia Auth Portal.
    auth: "portal",
    url: "https://example.test/privada",
  };
  void apiPortal;
}

void projectionAndResultTests;
void methodContractTests;
