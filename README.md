# SDK de MicroApps

## Instalacao

```typescript
import {
  aiFunction,
  api,
  type Mensagem,
  MicroApp,
  type MicroAppDocumentation,
  moderator,
  p,
  postprocessing,
  preprocessing,
} from "jsr:@virti/microapp-sdk@0.40.0";
```

## Versao recomendada

Para novos Microapps, use a versao `0.40.0`, conforme os exemplos deste
documento.

Microapps existentes mantêm a versao fixada no import e nao sao atualizados
automaticamente. Nao troque o pin apenas porque existe uma versao mais nova: a
migracao deve ser deliberada e validada para as capacidades realmente usadas.

O pin preserva os bytes da SDK importada, mas um Microapp também pode depender
de capacidades da plataforma que evoluem. Migre um Microapp existente quando ele
precisar das APIs da `0.40.0` ou quando alguma capacidade utilizada tiver
mudado. Antes de publicar a revisao migrada:

- atualize o pin da SDK;
- ajuste os contratos indicados neste README;
- execute type-check e testes do Microapp;
- valide o comportamento no caminho real de uso;
- mantenha identificada a revisao anterior para rollback.

## Documentacao do Microapp

Um Microapp pode declarar documentacao publica tipada. A metadata e opcional e
sua ausencia nao impede teste, validacao ou publicacao:

```typescript
import {
  MicroApp,
  type MicroAppDocumentation,
} from "jsr:@virti/microapp-sdk@0.40.0";

export default class ConsultaRecursos extends MicroApp {
  static override readonly __documentation__ = {
    description: "Consulta recursos do dominio configurado.",
    constructorParams: {
      endpoint: "URL HTTPS base do servico consultado.",
      limite: "Quantidade maxima de itens retornados por consulta.",
    },
  } satisfies MicroAppDocumentation;

  constructor(
    public endpoint = "",
    public limite = 20,
  ) {
    super();
  }
}
```

Quando presente, `description` documenta o Microapp e `constructorParams` aceita
somente nomes reais do construtor. Uma chave desconhecida, uma descricao que nao
seja string, spread, propriedade computada ou valor dinamico torna a metadata
invalida. O unico invólucro aceito para o objeto literal e o `satisfies`
mostrado no exemplo; casts, chamadas e referencias externas nao sao avaliados.
Campos computados nao relacionados da classe continuam permitidos. Um construtor
sem parametros usa `constructorParams: {}`.

Há exemplos executáveis em `exemplos/documentacao/`: um Microapp sem parâmetros
de construtor e uma fixture inválida cuja chave desconhecida deve ser rejeitada
na extração do schema.

A metadata explicita tem prioridade sobre JSDoc. Microapps antigos continuam
usando o fallback de JSDoc, inclusive `@param` no construtor. A documentacao
aparece no Portal, nos formularios e tooltips de configuracao e pode ser
entregue a uma LLM. Ela deve ser texto simples e nunca conter valores de token,
senha, chave ou outra credencial. Explicacoes como "use um token configurado"
sao validas; atribuicoes com valor, tokens reconheciveis e blocos PEM sao
rejeitados.

Limites: 4000 caracteres para a descricao geral, 2000 por parametro, 128 para o
nome do parametro e 256 para o tipo inferido do construtor.

Sem metadata e sem JSDoc, as descricoes ficam vazias e o schema continua valido.
Parametros sem default nao recebem `default: null`; defaults declarados,
inclusive `false`, `0`, string vazia e `null`, preservam seu valor. A revisao
Git ou SHA do ZIP fica no envelope da publicacao, separada do schema semantico.

---

## HTTP API com `@api`

`@api` registra um metodo do microapp como handler HTTP. Ele serve para
dashboards, webhooks customizados, arquivos, endpoints JSON/texto/binario e
integracoes que precisam chamar o microapp direto pelo browser ou por
ferramentas externas.

Ele e diferente de `@exposed`: `@api` recebe uma request HTTP estruturada e
retorna uma resposta HTTP completa; nao passa pelo LLM e nao envia mensagem para
WhatsApp/Chatwoot.

### Import

```typescript
import {
  api,
  ApiRequest,
  ApiResponse,
  MicroApp,
} from "jsr:@virti/microapp-sdk@0.40.0";
```

### Decorator

```typescript
@api({ path: "/dash/*", methods: ["GET", "POST", "PATCH"] })
async dashboard(req: ApiRequest): Promise<ApiResponse> {
    return ApiResponse.json({ ok: true });
}
```

Campos do decorator:

- `path`: caminho publico dentro de `/api/...`. Aceita path exato (`/status`) ou
  wildcard de prefixo (`/dash/*`).
- `methods`: lista obrigatoria dos metodos HTTP permitidos.

### Request

O metodo recebe `ApiRequest`:

```typescript
type ApiRequest = {
  requestId: string;
  method: string;
  path: string;
  query: ApiQuery;
  headers: ApiHeaders;
  contentType: string | null;
  contentLength: number;
  idRobo: number;
  idMicroapp: number;
  idUsuario: string | null;

  json(): Promise<unknown>;
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
};
```

Helpers:

```typescript
const token = req.headers.get("x-dashboard-key");
const busca = req.query.get("busca");
const todos = req.query.getAll("tag");
const body = await req.json();
```

Identidade:

- `req.idUsuario === null`: primeira execucao, na sandbox API do robo.
- `req.idUsuario !== null`: execucao ja esta na sandbox do usuario escolhido via
  `ApiResponse.asUser()`.
- O browser nunca deve enviar `idUsuario` como fonte de verdade. Se precisar
  autenticar usuario, o microapp deve validar header/cookie/body/chave propria e
  entao usar `asUser`.

### Response

O metodo pode retornar `ApiResponse` ou qualquer objeto serializavel. Um objeto
puro produz uma resposta JSON `200`.

```typescript
return ApiResponse.json({ ok: true }, { status: 200 });

return ApiResponse.text("ok", {
  status: 200,
  headers: { "x-debug": "1" },
});

return ApiResponse.binary(bytes, {
  status: 200,
  contentType: "application/pdf",
  headers: { "content-disposition": "attachment; filename=relatorio.pdf" },
});

return ApiResponse.empty({ status: 204 });
```

A plataforma valida status HTTP, sanitiza headers contra quebra de linha
(`\r`/`\n`) e calcula headers controlados como `Content-Length`.

Na SDK 0.40, handlers `@api` sao publicos na fronteira da plataforma. Somente
`auth: "public"` pode ser declarado; `auth: "portal"` esta indisponivel e e
rejeitado. Quando necessario, o Microapp deve autenticar a requisicao com seu
proprio mecanismo antes de usar `ApiResponse.asUser`.

### `ApiResponse.asUser(idUsuario)`

`asUser` nao e uma resposta enviada ao browser. Ele solicita que a plataforma
continue o mesmo handler no contexto do usuario autenticado.

Fluxo:

1. O handler recebe `req.idUsuario === null` e valida a identidade usando o
   mecanismo escolhido pelo Microapp.
2. O Microapp retorna `ApiResponse.asUser("chatwoot_123")`.
3. O handler e chamado novamente com `req.idUsuario` preenchido e os wrappers
   contextuais associados ao usuario autenticado.
4. A resposta dessa chamada e enviada ao browser.

Exemplo:

```typescript
export default class TasksBoard extends MicroApp {
  constructor() {
    super();
  }

  @api({ path: "/dash/*", methods: ["GET", "POST", "PATCH"] })
  async dashboard(req: ApiRequest): Promise<ApiResponse> {
    if (req.idUsuario === null) {
      const chave = req.headers.get("x-dashboard-key") ?? req.query.get("key");
      const idUsuario = await this.validarChaveDashboard(chave);

      if (!idUsuario) {
        return ApiResponse.json(
          { erro: "Ative o dashboard conversando com o robo." },
          { status: 401 },
        );
      }

      return ApiResponse.asUser(idUsuario);
    }

    if (req.method === "GET") {
      return ApiResponse.json(await this.carregarDashboard(req.idUsuario));
    }

    const body = await req.json();
    return ApiResponse.json(await this.aplicarMudanca(req.idUsuario, body));
  }

  private async validarChaveDashboard(
    chave: string | null,
  ): Promise<string | null> {
    if (!chave) return null;

    // Exemplo: a regra e do microapp. Pode usar infosRobo, infosUser,
    // varsUser, API externa, cookie assinado, etc.
    const mapa = await this.infosRobo.get({ chave: "tasks_dashboard_keys" }) ??
      {};
    return mapa[chave]?.id_usuario ?? null;
  }

  private async carregarDashboard(idUsuario: string) {
    return { idUsuario, projetos: [] };
  }

  private async aplicarMudanca(idUsuario: string, body: unknown) {
    return { ok: true, idUsuario, body };
  }
}
```

A plataforma permite no maximo uma troca `asUser` por request.

### Chatwoot: `id_user` e `conversation_id`

Nos wrappers do Chatwoot, `id_user` identifica o usuário e permite que a
plataforma resolva uma conversa apropriada no contexto atual. Essa estrategia de
resolucao nao faz parte do contrato publico e pode evoluir.

Para operar diretamente em uma conversa específica, use `conversation_id` nos
métodos que aceitam alvo de conversa. Envie `id_user` ou `conversation_id`,
nunca os dois. Se os dois forem enviados, a plataforma retorna erro por
ambiguidade.

Métodos que aceitam `conversation_id`:

- `interface_chatwoot.get_atendente`
- `interface_chatwoot.send_to_human`
- `interface_chatwoot.assign_agent`
- `interface_chatwoot.assign_team`
- `interface_chatwoot.unassign_conversation`
- `interface_chatwoot.add_label`
- `interface_chatwoot.set_labels`
- `interface_chatwoot.send_private_note`
- `interface_chatwoot.get_conversation_details`
- `interface_chatwoot.toggle_conversation_status`

`send_message` e `send_template` continuam usando `id_user`, porque dependem do
contato/canal de envio.

Exemplo:

```typescript
await this.interface_chatwoot.add_label({
  conversation_id: 12345,
  label: "prioridade_alta",
});

await this.interface_chatwoot.toggle_conversation_status({
  conversation_id: 12345,
  status: "snoozed",
  snoozed_until: 1757506877,
});
```

`status: "snoozed"` pode receber `snoozed_until` em timestamp Unix, em segundos.
Se `snoozed_until` for omitido, o Chatwoot suspende a conversa até a próxima
resposta do usuário.

Para descobrir outras conversas do mesmo usuário, use `get_user_conversations`:

```typescript
const conversas = await this.interface_chatwoot.get_user_conversations({
  id_user: "chatwoot_5511999999999",
  statuses: ["open", "pending", "snoozed"],
});
```

Essa função retorna apenas conversas em inboxes Chatwoot vinculadas ao robô
atual. Use os `id` retornados como `conversation_id` se precisar atualizar uma
conversa específica.

### WhatsApp direto

`this.interface_whatsapp_no` representa a interface direta `whatsapp_no`. Seus
metodos recebem um unico objeto de argumentos:

```typescript
const idUsuario = await this.interface_whatsapp_no.get_id_user_from_number({
  phone_number: "11999999999",
});

const entrega = await this.interface_whatsapp_no.send_message({
  conversa: this.conversa,
  id_user: idUsuario!,
});
```

`send_message` e `send_template` retornam `status` (`sent`, `pending` ou
`not_applicable`) e `message_ids`. O retorno deve ser verificado antes de
considerar a entrega concluida.

### Identidade e contexto da conversa

`this.conversa.ids()` retorna uma tuple estavel na ordem
`[idRobo, idUsuario, idCanal, idGrupo]`. `idGrupo` e `null` em conversa
individual. Os dois primeiros itens mantem compatibilidade com destructuring
existente:

```typescript
const [idRobo, idUsuario] = await this.conversa.ids();
const [, , idCanal, idGrupo] = await this.conversa.ids();
```

Nao determine canal, usuario ou grupo pelo formato/prefixo de um ID. Use sempre
o campo explicito retornado pelo SDK.

`this.conversa.contexto_grupo()` retorna um objeto estrutural `GrupoContext` em
grupo e `null` em conversa individual. Nao use `instanceof`. O contexto contem
`id_grupo`, `nome_grupo`, `id_participante`, `nome_participante`,
`reply_to_message_id`, `message_id_trigger` e `message_thread_id`.

### Utilidades

Os metodos com argumentos de `this.utils` recebem um unico objeto, como os
demais wrappers da bridge:

```typescript
const emailValido = await this.utils.validar_email({
  email: "usuario@exemplo.com",
});
const telefone = await this.utils.validar_telefone({
  telefone: "11999999999",
});
const texto = await this.utils.truncar({
  texto: "Conteudo longo",
  max_chars: 1000,
});
const similaridade = await this.utils.cosine_similarity({
  a: [1, 0],
  b: [0.8, 0.2],
});
```

### Erros da bridge

Falhas de wrappers rejeitam com `BridgeError`, contendo somente mensagem
sanitizada e categoria. Como o transporte pode nao preservar o prototype, use o
guard estrutural em vez de depender de `instanceof`:

```typescript
import { isBridgeError, type MicroApp } from "jsr:@virti/microapp-sdk@0.40.0";

export async function validarEmail(app: MicroApp): Promise<void> {
  try {
    await app.utils.validar_email({ email: "valor-invalido" });
  } catch (erro) {
    if (isBridgeError(erro)) {
      await app.logger.warning({
        msg: `${erro.category}: ${erro.message}`,
      });
    }
  }
}
```

### Boas praticas

- Nao retorne banco inteiro para o browser; filtre dentro do microapp antes de
  responder.
- Nao confie em `idUsuario` vindo do browser; use `asUser` depois de autenticar.
- Configuracao de autenticacao desconhecida e rejeitada. Na versao 0.40.0,
  somente `auth: "public"` e aceito; Auth Portal permanece indisponivel e falha
  fechado.
- Para dashboard multiusuario, prefira uma chave/cookie/header proprio do
  microapp, validado no primeiro passo com `req.idUsuario === null`.
- Respostas grandes devem usar async quando fizer sentido.
- Use `ApiResponse.binary` para arquivos; configure `contentType` corretamente.
- Evite fazer trabalho pesado em request sync; sync segura uma conexao HTTP
  aberta.
- Nao dependa de `@api` para enviar mensagem ao canal. Se precisar disparar
  conversa/canal, use wrappers apropriados dentro do contexto de usuario apos
  `asUser`.

### Teste de um Microapp

Para testar decorators e helpers com a versão pública documentada:

```typescript
import {
  api,
  ApiRequest,
  ApiResponse,
  MicroApp,
} from "jsr:@virti/microapp-sdk@0.40.0";
```

Rode os testes locais com mocks dos wrappers:

```shell
MOCK=1 deno test --allow-env --allow-read
```

---

## Tarefas Agendadas

O Scheduler 0.40 usa estrategias explicitas. `metodo_direto` executa o metodo e
entrega seu retorno sem uma nova rodada do modelo. `metodo_pipeline` executa o
metodo e retoma a pipeline com o contexto persistido:

O conjunto de operações e estados pode evoluir; não use uma contagem fixa como
contrato. Decorators não formam a lista de métodos agendáveis: o Scheduler
aceita callables declarados diretamente pela classe concreta, inclusive sem
decorator, mas não métodos apenas herdados da classe base. Isso não expõe o
método por HTTP, PortalAPI ou como AI Function.

```typescript
const direto = await this.metodosagendados.agenda_tarefa({
  method_name: "enviar_lembrete",
  parametros: { id_usuario: "usuario_123" },
  estrategia: "metodo_direto",
  execution_date: "2026-07-30T15:00:00Z",
  metadados: {
    destino: "privado",
    rota: { canal: "telegram", id_interface: "interface-1" },
  },
});

const pipeline = await this.metodosagendados.agenda_tarefa({
  method_name: "consultar_status",
  parametros: { id_usuario: "usuario_123" },
  estrategia: "metodo_pipeline",
  contexto_execucao: "Responder ao usuario com o status solicitado.",
  execution_date: "2026-07-30T12:30:00-03:00",
  metadados: {
    destino: "privado",
    rota: { canal: "telegram", id_interface: "interface-1" },
  },
});

if (!direto.success) {
  throw new Error(direto.error);
}

console.log(direto.data.schedule_id);
console.log(direto.data.proxima_execucao);
```

`background` nao faz parte do contrato. Para entregar uma receita ao modelo, sem
metodo sentinela, use `agenda_receita`; a estrategia retornada na listagem sera
`receita_pipeline`:

```typescript
await this.metodosagendados.agenda_receita({
  receita:
    "Consultar as pendencias atuais e avisar o usuario se houver alguma.",
  cron: "0 9 * * 1-5",
  timezone: "America/Sao_Paulo",
  fim: "2026-12-31T23:59:59Z",
  metadados: {
    origem: "resumo_diario",
    destino: "privado",
    rota: { canal: "telegram", id_interface: "interface-1" },
  },
});
```

`execution_date` e `cron` sao alternativas e nao podem ser enviados juntos. O
cron segue a sintaxe do croniter 7.0.0 e aceita expressoes de cinco campos,
segundos no sexto campo, ano no setimo campo e aliases como `@daily`. Alem de
listas, intervalos, passos e nomes de meses/dias, sao aceitos `L`, `#`, `W`, `?`
e as demais formas validadas sem `hash_id`; `H` nao e aceito sem essa
identidade. `R` possui semantica aleatoria propria do croniter e pode escolher
outro valor quando o calendario for recalculado. O validador verifica intervalo
minimo de 60 segundos entre as duas primeiras ocorrencias. Quando dia do mes e dia da semana estao
restritos, ambos precisam coincidir.

O cron exige timezone IANA e a plataforma e a autoridade de calendario, aliases,
nome canonico e DST. O SDK consome o corpus IANA contratual gerado a partir do
pacote `tzdata` pinado; `Intl` e o tzdata do host nao sao autoridades. Aliases
reconhecidos sao retornados com o nome canonico e valores desconhecidos falham
sem fallback. Todo timestamp, incluindo `execution_date` e `fim`, deve informar
`Z` ou um offset explicito no formato `+/-HH:MM`; entradas sem timezone falham
antes da bridge. O offset informado e autoritativo, fracoes de ate seis digitos
sao preservadas e a saida e normalizada em UTC com `+00:00`. One-shot publico
precisa estar no futuro.

O campo canonico dos argumentos do metodo e `parametros`, sempre como um unico
objeto JSON estrito. `agenda_tarefa` nao aceita `receita` e `agenda_receita` nao
aceita `method_name`. `metodo_pipeline` exige `contexto_execucao`; contexto e
receita usam, individualmente, no maximo 20% da capacidade de entrada
efetivamente disponivel no modelo e sao revalidados no disparo. As tres
estrategias exigem metadados de entrega congelados com `destino`, `rota.canal` e
`rota.id_interface`; execucoes de grupo tambem exigem `id_grupo`. Em Chatwoot, a
rota exige ainda `inbox_id` e `conversation_id` positivos.

`listar_tarefas({ pagina: 1, limite: 100 })` lista definicoes.
`listar_execucoes({ schedule_id, pagina: 1, limite: 100 })` lista somente as
ocorrencias de uma definicao, incluindo estrategia, status, tentativa,
resultado, erro sanitizado e timestamps coerentes com o status.
`cancelar_tarefa_por_id` e `editar_tarefa` usam o `schedule_id` opaco;
`cancelar_tarefa` usa `method_name`. Cancelamentos repetidos sao idempotentes.
Todas as mutacoes retornam uma resposta discriminada por `success`.

Campos opcionais omitidos preservam o valor atual. `null` nao e aceito. Uma
definicao so pode ser editada antes da materializacao da proxima ocorrencia e
nao pode ser cancelada depois que a execucao comecou. Recorrencias nao se
sobrepoem, fazem no maximo um catch-up e continuam na proxima janela depois de
`failed` ou `uncertain`. Uma ocorrencia incerta nunca e repetida
automaticamente.

Parametros aceitam ate 256 KiB de JSON UTF-8 e metadados ate 128 KiB. Resultado
aceita ate 64 KiB de JSON canonico e nao e truncado; erro sanitizado aceita ate
64 KiB e pode ser truncado em fronteira UTF-8. Os limites operacionais de
definicoes ativas e criacoes por minuto sao fornecidos pelo ambiente de
execucao; `0` significa ilimitado e e o valor inicial.

Durante uma ocorrencia agendada, `contexto_execucao({})` retorna `schedule_id`,
`execution_id`, `scheduled_for`, `attempt` e `idempotency_key`. Fora desse
contexto, retorna `null`. Use a `idempotency_key` em integracoes que suportem
deduplicacao. Codigo e configuracao de construtor atuais sao carregados no
disparo; parametros, contexto, receita e metadados ficam congelados por
ocorrencia. Em receitas, `hoje` e `ontem` usam `scheduled_for`; o horario real
do disparo permanece separado para auditoria. Construtores nao devem produzir
efeitos externos.

Em testes locais, `SchedulerMetodos` aceita uma `SchedulerMockConfig`
deterministica com relogio, gerador de UUID, limites, contador real de tokens,
validador de rota e o corpus cron contratual empacotado. O mock falha sem um
validador que confirme tenant, interface e destino, recusa `metodo_pipeline` ou
`receita_pipeline` sem dados reais do modelo e recusa cron sem vetor
autoritativo; ele nao estima tokens nem aprova calendario por uma implementacao
independente. A simulacao de materializacao e execucao futura e um seam interno
da suite da SDK e nao integra a API publica do mock.

---

## LLM e AI Functions

AI Functions sao tools que o LLM pode chamar durante a conversa. O helper `p`
declara os parâmetros e os metadados aceitos nos formatos atual e legado.

O retorno pode ser texto para o modelo ou a tupla `[interrompe, resposta]`. A
resposta aceita texto, `Mensagem` ou uma lista desses itens. `interrompe: true`
envia o conteúdo diretamente e encerra a pipeline; `false` envia o conteúdo,
registra o resultado da tool e permite que o modelo continue.
`JSON.stringify(...)` é texto e permanece válido.

### Chamadas diretas ao LLM

`this.llm.run` aceita mensagens com os papéis `system`, `developer`, `user`,
`assistant`, `function` e `tool`. O conteúdo pode ser uma string ou uma lista
multimodal com blocos de texto e imagem. O primeiro item do retorno é
`string | null`; trate `null` antes de usar o conteúdo. O terceiro item contém
as tool calls tipadas e usa `[]` quando não houver chamadas.

```typescript
import {
  type ExecutarLLMParams,
  type ResultadoLLM,
} from "jsr:@virti/microapp-sdk@0.40.0";

const entrada: ExecutarLLMParams = {
  mensagens: [{
    role: "developer",
    content: [
      { type: "text", text: "Descreva a imagem de forma objetiva." },
      { type: "image_url", image_url: { url: "data:image/png;base64,AAAA" } },
    ],
  }],
};

export function lerResultado([conteudo, motivo, tools]: ResultadoLLM) {
  return { conteudo: conteudo ?? "Sem conteúdo textual.", motivo, tools };
}

void entrada;
```

`tools` e `response_format` são alternativas: não envie ambos preenchidos na
mesma chamada.

### Helper `p` — Referencia completa

```typescript
import { p } from "jsr:@virti/microapp-sdk@0.40.0";

// ── Primitivos ──────────────────────────────────────────────────────────
p.string("Descricao do campo."); // tipo string
p.integer("Descricao."); // tipo inteiro
p.number("Descricao."); // tipo numerico (float)
p.boolean("Descricao."); // tipo booleano

// ── Enum (valores fechados) ─────────────────────────────────────────────
p.enum(["MQL", "SQL"], "Tipo de processo.");
p.enum(["baixa", "media", "alta"], "Prioridade da tarefa.");

// ── Array ───────────────────────────────────────────────────────────────
p.array(p.string("Uma tag."), "Lista de tags.");
p.array(p.integer("ID de um item."), "IDs dos itens selecionados.");

// ── Sub-objeto (grupo de params com description e when_to_call proprios) ─
p.object({
  __description__: "O que este grupo de params faz.",
  __when_to_call__: "Quando o LLM deve usar estes params.",
  properties: {
    campo1: p.string("Descricao."),
    campo2: p.integer("Descricao.").optional(),
  },
});

// ── Sub-objeto sem params (acao que nao precisa de dados) ───────────────
p.object({
  __description__: "Sai do modo atual.",
  __when_to_call__: "Quando o usuario quiser voltar.",
});

// ── Sub-objeto com override total ───────────────────────────────────────
p.object({
  __description__: "Modo restrito.",
  __when_to_call__: "Apenas quando o admin solicitar.",
  __override__: false, // ignora o original, usa so o que esta aqui
  properties: {
    id: p.integer("ID obrigatorio neste modo."),
  },
});

// ── Modificador .optional() — funciona em qualquer p.* ─────────────────
p.string("Campo opcional.").optional();
p.integer("ID opcional.").optional();
p.enum(["a", "b"], "Opcao.").optional();
p.array(p.string("Uma tag."), "Tags.").optional();
p.object({
  __description__: "Filtros opcionais.",
  __when_to_call__: "Quando o usuário quiser restringir a consulta.",
  properties: {
    termo: p.string("Texto a procurar.").optional(),
  },
}).optional();
```

### Metadados da tool

- `__description__`: descrição obrigatória exibida no schema.
- `__when_to_call__`: condição obrigatória de uso; `{this}` representa o nome da
  função.
- `__auto_moderate__`: controla a moderação automática e usa `true` por padrão.
- `__background__`: solicita execução em background e usa `false` por padrão.
- `__override__`: em `p.object`, `false` substitui a definição original em vez
  de combiná-la.

---

### Exemplo 1: AI Function simples (params flat, sem acoes)

Para funcoes com poucos params, sem necessidade de agrupamento:

```typescript
@aiFunction(() => ({
    __description__: "Busca informacoes no banco de conhecimento via RAG.",
    __when_to_call__: "Chame {this} quando nao houver informacoes suficientes para responder.",
    params: {
        busca: p.string("Termo ou pergunta a buscar."),
        incluir_midias: p.boolean("Se true, busca tambem em midias (PDFs, imagens)."),
    },
}))
async consultar_banco(params: { busca: string; incluir_midias: boolean }) {
    // implementacao...
    return `Resultado da busca: ...`;
}
```

### Exemplo 2: AI Function com params opcionais

```typescript
@aiFunction(() => ({
    __description__: "Transfere o atendimento para um humano.",
    __when_to_call__: "Chame {this} quando o usuario solicitar falar com um atendente humano.",
    params: {
        motivo: p.string("Motivo da transferencia.").optional(),
        departamento: p.enum(["vendas", "suporte", "financeiro"], "Departamento destino.").optional(),
        urgente: p.boolean("Se true, marca como prioridade alta.").optional(),
    },
}))
async transferir(params: { motivo?: string; departamento?: string; urgente?: boolean }) {
    return `Transferindo para ${params.departamento || "atendimento geral"}...`;
}
```

### Exemplo 3: AI Function com acoes agrupadas (padrao recomendado)

Agrupa multiplas operacoes de um mesmo dominio em 1 tool com enum de `acao`:

```typescript
@aiFunction(() => ({
    __description__: "Gerencia tarefas do usuario no quadro de atividades.",
    __when_to_call__: "Chame {this} para listar, criar, editar ou remover tarefas.",
    params: {
        acao: p.enum(["listar", "criar", "editar", "remover"], "Acao a executar."),
        listar: p.object({
            __description__: "Lista tarefas com filtros opcionais.",
            __when_to_call__: "Quando o usuario pedir para ver suas tarefas.",
            properties: {
                status: p.enum(["todas", "pendente", "andamento", "concluida"], "Filtro por status.").optional(),
                responsavel: p.string("Filtro por responsavel.").optional(),
                pagina: p.integer("Pagina (padrao: 1).").optional(),
            },
        }).optional(),
        criar: p.object({
            __description__: "Cria uma nova tarefa.",
            __when_to_call__: "Quando o usuario quiser criar ou anotar uma tarefa.",
            properties: {
                titulo: p.string("Titulo da tarefa."),
                descricao: p.string("Descricao detalhada.").optional(),
                prioridade: p.enum(["baixa", "media", "alta"], "Prioridade.").optional(),
                responsavel: p.string("ID do responsavel.").optional(),
            },
        }).optional(),
        editar: p.object({
            __description__: "Edita uma tarefa existente.",
            __when_to_call__: "Quando o usuario quiser alterar titulo, status ou prioridade de uma tarefa.",
            properties: {
                id_tarefa: p.integer("ID da tarefa."),
                titulo: p.string("Novo titulo.").optional(),
                status: p.enum(["pendente", "andamento", "concluida"], "Novo status.").optional(),
                prioridade: p.enum(["baixa", "media", "alta"], "Nova prioridade.").optional(),
            },
        }).optional(),
        remover: p.object({
            __description__: "Remove uma tarefa permanentemente.",
            __when_to_call__: "NUNCA execute sem confirmacao explicita do usuario.",
            properties: {
                id_tarefa: p.integer("ID da tarefa a remover."),
            },
        }).optional(),
    },
}))
async tarefas(params: { acao: string; listar?: any; criar?: any; editar?: any; remover?: any }) {
    switch (params.acao) {
        case "listar":
            // ...
            return "Tarefas: ...";
        case "criar":
            return `Tarefa '${params.criar?.titulo}' criada.`;
        case "editar":
            return `Tarefa #${params.editar?.id_tarefa} atualizada.`;
        case "remover":
            return `Tarefa #${params.remover?.id_tarefa} removida.`;
        default:
            return `Acao '${params.acao}' nao reconhecida.`;
    }
}
```

### Exemplo 4: AI Function com arrays e objetos complexos

```typescript
@aiFunction(() => ({
    __description__: "Envia mensagens em massa para uma lista de contatos.",
    __when_to_call__: "Chame {this} quando o usuario quiser enviar mensagem para multiplos contatos.",
    __background__: true,  // executa em background (nao bloqueia)
    params: {
        telefones: p.array(p.string(), "Lista de telefones no formato +55119XXXXXXXX."),
        mensagem: p.string("Texto da mensagem a enviar."),
        agendar_para: p.string("Data/hora ISO 8601 para agendar o envio.").optional(),
    },
}))
async envio_massa(params: { telefones: string[]; mensagem: string; agendar_para?: string }) {
    return `Enviando para ${params.telefones.length} contatos...`;
}
```

### Exemplo 5: AI Function com hard-disable dinamico

Desabilita a funcao em runtime baseado em estado da conversa:

```typescript
@aiFunction(async (mapp) => {
    // Verifica se a funcionalidade esta habilitada
    const habilitado = await mapp.vars.get({ chave: "habilitar_agendamento" });
    if (!habilitado) return null; // hard-disable — funcao nao aparece pro LLM

    // Verifica se ja tem email cadastrado
    const email = await mapp.vars.get({ chave: "email_usuario" });

    return {
        __description__: "Agenda uma reuniao no calendario.",
        __when_to_call__: "Chame {this} quando o usuario quiser agendar uma reuniao ou demonstracao.",
        params: {
            horario: p.string("Data e hora no formato ISO 8601."),
            assunto: p.string("Assunto da reuniao."),
            // Se ja tem email, nao precisa pedir de novo
            ...(email ? {} : {
                email: p.string("Email do convidado."),
            }),
        },
    };
})
async agendar(params: { horario: string; assunto: string; email?: string }) {
    return `Reuniao agendada para ${params.horario}.`;
}
```

### Exemplo 6: AI Function com description/when_to_call dinamicos

O setup async permite construir textos com variaveis em runtime:

```typescript
@aiFunction(async (mapp) => {
    const condicoes = await mapp.vars.get({ chave: "condicoes_etapa" });
    if (!condicoes || condicoes.length === 0) return null;

    const lista = condicoes.map((c: any) => `- **${c.nome}**: ${c.descricao}`).join("\n");
    const nomes = condicoes.map((c: any) => c.nome);

    return {
        __description__: "Redireciona o usuario para uma etapa do fluxo.",
        __when_to_call__: `Chame {this} SOMENTE quando uma das condicoes for atendida:\n\n${lista}\n\nNunca chame se nenhuma condicao for atendida.`,
        __auto_moderate__: false,
        params: {
            condicao_satisfeita: p.enum(nomes, "Nome da condicao que foi satisfeita."),
        },
    };
})
async direcionar(params: { condicao_satisfeita: string }) {
    return `Redirecionando: condicao '${params.condicao_satisfeita}' satisfeita.`;
}
```

### Exemplo 7: AI Function com `__auto_moderate__` = false

Desativa a moderacao automatica (util para funcoes que retornam conteudo livre):

```typescript
@aiFunction(() => ({
    __description__: "Retorna informacoes de preco dos planos.",
    __when_to_call__: "SEMPRE chame {this} quando o usuario perguntar sobre precos ou valores. NUNCA invente precos.",
    __auto_moderate__: false,
    params: {
        plano: p.enum(["Pro", "Avancado"], "Plano escolhido."),
        quantidade: p.number("Numero de atendimentos mensais."),
    },
}))
async calcular_preco(params: { plano: string; quantidade: number }) {
    // calculo real...
    return `Plano ${params.plano}: R$ 2.087,79/mes para ${params.quantidade} atendimentos.`;
}
```

### Exemplo 8: AI Function com `__background__` = true

Executa em background sem bloquear a resposta do LLM:

```typescript
@aiFunction(() => ({
    __description__: "Exporta conversas para CSV. Roda em background.",
    __when_to_call__: "Chame {this} quando o usuario solicitar exportacao ou relatorio de conversas.",
    __background__: true,
    params: {
        id_robo: p.integer("ID do robo.").optional(),
        data_inicio: p.string("Data inicio ISO 8601.").optional(),
        data_fim: p.string("Data fim ISO 8601.").optional(),
    },
}))
async exportar_csv(params: { id_robo?: number; data_inicio?: string; data_fim?: string }) {
    // processamento demorado...
    return "Arquivo CSV gerado e enviado.";
}
```

### Exemplo 9: AI Function que varia por interface (WhatsApp vs Web)

```typescript
@aiFunction(async (mapp) => {
    const iface = await mapp.controlador_interface.get_interface_nome();
    const isWhatsapp = iface === "whatsapp";

    return {
        __description__: "Autentica o usuario no sistema.",
        __when_to_call__: "Chame {this} quando o usuario precisar se identificar.",
        params: isWhatsapp
            ? {
                // No WhatsApp, o telefone ja eh conhecido
                cpf: p.string("CPF do usuario."),
            }
            : {
                // Na web, precisa de telefone tambem
                cpf: p.string("CPF do usuario."),
                telefone: p.string("Telefone com DDD."),
                senha: p.string("Senha de acesso."),
            },
    };
})
async autenticar(params: { cpf: string; telefone?: string; senha?: string }) {
    return `Usuario ${params.cpf} autenticado.`;
}
```

### Exemplo 10: AI Function com sub-objeto sem params (acao vazia)

```typescript
@aiFunction(() => ({
    __description__: "Gerencia a impersonacao de contas.",
    __when_to_call__: "Chame {this} para impersonar ou sair da impersonacao.",
    params: {
        acao: p.enum(["impersonar", "sair"], "Acao."),
        impersonar: p.object({
            __description__: "Impersona outra conta.",
            __when_to_call__: "Quando o admin quiser operar em outra conta.",
            properties: {
                id_conta: p.integer("ID da conta a impersonar."),
            },
        }).optional(),
        sair: p.object({
            __description__: "Sai da impersonacao.",
            __when_to_call__: "Quando quiser voltar a conta original.",
            // sem properties — nao precisa de params
        }).optional(),
    },
}))
async impersonacao(params: { acao: string; impersonar?: any; sair?: any }) {
    if (params.acao === "impersonar") {
        return `Impersonando conta ${params.impersonar?.id_conta}.`;
    }
    return "Saiu da impersonacao.";
}
```

---

## Portal API

Micro apps TypeScript acessam a API da plataforma via `this.portalApi`. O
`id_conta` e injetado automaticamente — nunca precisa informar.

Todas as operações retornam `PortalResponse<T>`. Faça narrowing pelo campo `ok`:
em sucesso existe `dados`; em falha existe `erro` sanitizado.

```typescript
import type { PortalResponse, Robo } from "jsr:@virti/microapp-sdk@0.40.0";

export function nomeDoRobo(resposta: PortalResponse<Robo>): string {
  if (!resposta.ok) {
    return `${resposta.erro.codigo}: ${resposta.erro.mensagem}`;
  }
  return resposta.dados.nome;
}
```

### Exemplo de uso

```typescript
// Listar robos
const robos = await this.portalApi.robos.listar();

// Buscar fluxo de um robo
const fluxo = await this.portalApi.robos.fluxo_buscar({ id_robo: 42 });

// Listar conversas com filtro
const conversas = await this.portalApi.conversas.listar({
  id_robo: 42,
  pagina: 1,
});

// Criar canal
const canal = await this.portalApi.canais.criar({
  tipo: "livechat",
  id_robo: 42,
});

// Pesquisar no banco de conhecimento
const resultado = await this.portalApi.banco_conhecimentos.pesquisar({
  query: "como configurar webhook",
  ids_bancos: [1],
});

// Exclusao em duas etapas: primeiro consulte o impacto, depois confirme
const impacto = await this.portalApi.robos.deletar({ id_robo: 42 });
const exclusao = await this.portalApi.robos.deletar({
  id_robo: 42,
  confirmar_acao: true,
});
```

`confirmar_acao: true` declara que o usuario autorizou a acao destrutiva. Sem
esse valor explicito, `robos.deletar` e `microapps.deletar` apenas retornam o
impacto e nao excluem. Se houver uma ocorrencia em execucao, as tarefas futuras
sao canceladas, o alvo e mantido e a exclusao deve ser repetida depois.

### Dominios e metodos disponiveis

A superfície evolui conforme as capacidades de negócio seguras e não possui uma
contagem fixa de domínios ou métodos.

- Administracao: `robos`, `canais`, `conversas`, `campanhas`, `integracoes`,
  `fontes_dados`, `banco_conhecimentos`, `microapps` e `dashboard`.
- Estado: `infos_user`, `vars_user`, `infos_robo` e `infos_conta`, com leitura,
  escrita, operacoes multi-chave e CAS. Uma chave ausente retorna `null`;
  `vars_user` aceita somente strings.
- Follow-up: `follow_up.status`, `follow_up.ativar` e `follow_up.desativar`.
- Billing: saldo, resumo, dimensoes, serie temporal, registros, ranking,
  capacidades e adicao administrativa de creditos. Permissoes continuam sendo
  validadas pela conta efetiva.
- Execucao: `microapps.executar` e `microapps.executar_async` aceitam somente
  metodos TypeScript com `@exposed`; `microapps.chamar_api` aceita somente rotas
  locais declaradas com `@api`.

Sem IDs explicitos, os dominios contextuais usam os mesmos objetos da conversa,
inclusive em pipeline efemera. IDs explicitos sempre passam pelas validacoes de
tenant. Os wrappers `InfosUser`, `VarsUser`, `InfosRobo`, `InfosConta` e
`FollowUp` sao atalhos contextuais para as mesmas capacidades e permanecem sem o
envelope `PortalResponse`.

`conversas.historico` aceita a janela `data_inicio`, `data_fim`, `offset` e
`limite`, alem das opcoes de tracking. Com `apenas_tracking: true`, o retorno
preserva `total_mensagens` e os campos agregados de tracking, sem `mensagens`.

Somente as capacidades documentadas nesta secao fazem parte da PortalAPI.
Transportes HTTP e fluxos de autenticacao externos a essa superficie nao sao
expostos pelos adapters.

## Arquivos

`this.arquivos.do_usuario()` lista anexos enviados pelo usuário. Por padrão,
começa no offset `0`, limita o resultado a `10` itens e não filtra o tipo.
`baixar` usa o diretório `arquivos_usuario` do workspace quando `destino` é
omitido.

`enviar_ao_usuario` anexa o arquivo à conversa atual. Informe exatamente uma
fonte: `caminho`, `data` em base64 ou `arquivo` como referência existente. Zero
fontes ou mais de uma fonte gera erro. Quando omitidos, `nome` usa o nome da
origem ou `"arquivo"`, `tipo` é inferido pela extensão com fallback
`"documento"`, e `incluir_link` não gera URL. Com link solicitado, a validade
padrão é de 600 segundos; `mimetype`, `tamanho`, `legenda` e `timestamp` podem
ser `null` quando não estiverem disponíveis.

```typescript
import type { MicroApp } from "jsr:@virti/microapp-sdk@0.40.0";

export async function anexarRelatorio(app: MicroApp) {
  return await app.arquivos.enviar_ao_usuario({
    caminho: "/workspace/relatorio.pdf",
    legenda: "Relatório solicitado.",
    incluir_link: true,
  });
}
```

## Prompt

`PromptNode` representa a árvore local disponível na execução. `add_item` separa
strings por quebra de linha e ignora linhas vazias; `remove_item` remove somente
a primeira correspondência exata. `node` busca apenas filhos diretos e cria um
quando não encontra, enquanto `find_node` faz busca recursiva e inclui o próprio
nó. `remove_node` remove filhos diretos com o nome informado.

`to_json` serializa a árvore. A limitação atual de `from_json` é aceitar apenas
um nó sem filhos; JSON com `children` não vazio é rejeitado. Esses objetos são
locais à execução e não representam leitura ao vivo de um prompt persistido.

## Interfaces

As interfaces disponíveis dependem do canal e da configuração do robô, sem uma
quantidade fixa de operações. Use `controlador_interface.get_interface_nome()`
para identificar explicitamente o canal; não deduza pelo formato de IDs. Métodos
que aceitam destino por usuário ou por conversa exigem exatamente uma dessas
formas. Retornos nullable, como busca de usuário por telefone ou atribuições não
encontradas, devem ser tratados antes do uso.

### Publicacao por ZIP

`validar` e `publicar` aceitam exatamente uma fonte: `zip_base64` ou
`validation_id`. A publicacao sempre exige `idempotency_key`; updates tambem
exigem `id_microapp` e `expected_lock_version`:

```typescript
const validacao = await this.portalApi.microapps.validar({
  nome: "Aplicacao de exemplo",
  entrypoint: "main.ts",
  zip_base64,
  idempotency_key: "validar-revisao-1",
  project_id,
  revision,
  revision_type: "git",
  artifact_sha256,
});

if (!validacao.ok || !("validation_id" in validacao.dados)) {
  throw new Error("A validacao nao produziu um identificador utilizavel.");
}
const validation_id = validacao.dados.validation_id;

const teste = await this.portalApi.microapps.testar_isolado({
  validation_id,
  execucao: {
    interface: "ai_function",
    alvo: "consultar",
    entrada: { id: 7 },
    capacidades: ["InfosUser.get"],
    fixtures: { InfosUser: { item: { id: 7 } } },
    timeout_ms: 30_000,
  },
});

const publicacao = await this.portalApi.microapps.publicar({
  validation_id,
  idempotency_key: "publicar-revisao-1",
  id_microapp,
  expected_lock_version,
  project_id,
  revision,
  revision_type: "git",
  artifact_sha256,
});
```

Os retornos incluem IDs de publicacao e validacao, identidade de projeto e
revisao, checksum, versao, lock e os indicadores `replayed` e `no_op`. Quando
`testar_isolado` recebe uma operacao generica sobre o artefato validado e
retorna `PASS`, `FAIL` ou `INCOMPLETE`, `execucao_hash` e evidencia sanitizada.
A plataforma nao interpreta manifesto, criterio, assertion ou politica de
publicacao do Microapp chamador; o proprio Microapp avalia o resultado e os
efeitos antes de decidir publicar. A `evidencia` e deliberadamente opaca: seus
campos internos nao fazem parte do contrato publico. O codigo testado usa os
wrappers normais e nao recebe flag especial de ambiente. Quando a plataforma usa
uma SDK candidata autorizada, `validar` e `publicar` podem incluir
`sdk_candidate` com apenas `version` e `tree_sha256`. O campo e omitido para uma
SDK estavel. `microapps.capacidades()` nao recebe argumentos.

---

## Migracao do SDK < 0.30

### O que mudou

- **Helper `p`** substitui `{ type: "string", description: "..." }` por
  `p.string("...")`
- **Dunders** no return do setup (`__description__`, `__when_to_call__`,
  `__auto_moderate__`, `__background__`)
- **`portalApi`** para acessar APIs da plataforma
- **`.optional()`** para marcar params opcionais

### Retrocompatibilidade

O formato antigo (`description`, `whenToCall`,
`{ type: "string", description: "..." }`) **continua funcionando**. A bridge
Python detecta a versao do SDK e aceita ambos. Nao e obrigatorio migrar micro
apps existentes imediatamente.

### Antes e depois

```typescript
// ── ANTES (SDK < 0.30) ─────────────────────────────────────────────────
@aiFunction(() => ({
    description: "Calcula preco.",
    whenToCall: "Chame {this} quando perguntar sobre precos.",
    auto_moderate: false,
    params: {
        plano: { type: "string", enum: ["Pro", "Avancado"], description: "Plano." },
        quantidade: { type: "number", description: "Quantidade de atendimentos." },
        incluir_desconto: { type: "boolean", description: "Aplicar desconto.", required: false },
    },
}))

// ── DEPOIS (SDK 0.30) ──────────────────────────────────────────────────
@aiFunction(() => ({
    __description__: "Calcula preco.",
    __when_to_call__: "Chame {this} quando perguntar sobre precos.",
    __auto_moderate__: false,
    params: {
        plano: p.enum(["Pro", "Avancado"], "Plano."),
        quantidade: p.number("Quantidade de atendimentos."),
        incluir_desconto: p.boolean("Aplicar desconto.").optional(),
    },
}))
```

---

## Preprocessing, Postprocessing e Moderadores

Preprocessing e postprocessing usam o mesmo controle de fluxo:

- `undefined` ou `null`: não adiciona resposta e continua;
- texto, `Mensagem` ou lista desses itens: adiciona e interrompe, preservando o
  comportamento legado;
- `[false, resposta]`: adiciona e continua pelos tiers seguintes;
- `[true, resposta]`: adiciona e interrompe os tiers seguintes.

Métodos do mesmo tier executam em paralelo, mas suas respostas são adicionadas
na ordem estável de registro. No preprocessing, continuar permite a execução da
LLM; no postprocessing, a resposta da LLM é preservada e o conteúdo novo é
adicionado depois dela.

```typescript
@preprocessing({ tier: -5000 })
async processaComando() {
    const last_msg = await this.conversa.get_last_message({ origem: "cliente" });
    if (last_msg!.conteudo.texto?.startsWith("!help")) {
        return "Comandos disponiveis: !help, !status";
    }
    // retornar undefined = nao interrompe a pipeline
}

@preprocessing({ tier: -4000 })
async adicionaContextoEContinua() {
    return [false, "Contexto adicional para esta execução."] as const;
}

@postprocessing({ tier: 0 })
async adicionaAssinatura() {
    return [true, "Mensagem adicionada após a resposta da LLM."] as const;
}

@moderator()
async moderaResposta(params: { model_responses: Mensagem[] }) {
    return params.model_responses.length > 0
      ? true
      : "Gere uma resposta visível para o usuário.";
}
```

---

## Rodando local

```typescript
import { MicroApp } from "jsr:@virti/microapp-sdk@0.40.0";

class MeuApp extends MicroApp {
  calcular_preco(params: { plano: string; quantidade: number }): string {
    return `${params.plano}: ${params.quantidade}`;
  }
}

const app = new MeuApp();

// Mocka a mensagem do usuario
app.conversa.mensagens = [{
  origem: "cliente",
  conteudo: { texto: "qual o preco do plano Pro?" },
}];

// Testa a funcao diretamente
const resultado = await app.calcular_preco({ plano: "Pro", quantidade: 500 });
console.log(resultado);
```

```shell
MOCK=1 deno run -A ./local.ts
```
