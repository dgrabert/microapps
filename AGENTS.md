# AGENTS.md — microapps SDK

## Documentacao canonica

- Antes de alterar decorators, entrypoints ou exposicao, ler
  `/homologacao/docs/arquitetura/microapps-entrypoints.md`.
- Antes de alterar PortalAPI, wrappers, DTOs, mocks ou compatibilidade, ler
  `/homologacao/docs/arquitetura/portal-sdk-contratos.md`.
- Antes de alterar Scheduler, ler
  `/homologacao/docs/arquitetura/scheduler.md` e os planos ativos indicados nele.
- Estes documentos definem o contrato de negocio; README e documentacao publica
  devem descreve-lo sem inventar capacidades.
- Durante a entrega SDK 0.40, ler tambem
  `/root/PLANO-SDK-0.40-CONSOLIDADO.md` e
  `/root/PLANO-MIGRACAO-CONSUMIDORES-SDK-0.40.md` para implementacao e rollout.

## Wrapped Methods

- Ao simular qualquer método `@wrapper` ou `@wrapperMethod`, não inventar campos
  ou semânticas; usar somente campos já tipados ou confirmados na documentação
  oficial/integração real.

## Documentação

- Na documentação pública do SDK, usar a convenção genérica "usuário". Não usar
  "lead" para descrever pessoas/conversas, porque o SDK atende contextos além de
  vendas.
- Nunca citar nomes de clientes reais na documentação, exemplos, testes ou mocks
  do SDK público. Use nomes genéricos/neutros.

## Release do SDK

- Antes de publicar uma nova versão, conferir a última versão publicada/tag
  existente.
- Atualizar apenas `deno.json` para a nova versão do pacote.
  `MicroApp.__version__` deriva automaticamente desse manifesto via
  `version.ts`; nunca duplicar a versão em código.
- Atualizar imports versionados do README público para a nova versão.
- Rodar os testes do SDK antes de criar tag/publicar.
- Antes de TODA nova versão, executar integralmente o RC local definido em
  `/root/PLANO-TESTE-SDK-RC-LOCAL.md`. O RC deve testar o pacote materializado
  por meio do seam aprovado `SDK_RC_TEST_MODE`, sem commit, tag, push ou
  publicação, e terminar em `PASS`.
- Depois de criar o commit candidato, rematerializar o pacote e exigir o mesmo
  `tree_sha256` aprovado no RC. Qualquer diferença de bytes invalida o RC e
  obriga repetir todos os gates afetados.
- `FAIL`, `INCOMPLETE`, gate não executado ou ausência de evidência proíbem
  publicação. O JSR nunca deve ser usado como ambiente de teste; o smoke
  pós-publicação cobre somente registry/CDN/documentação pública.
- O seam RC é exclusivo de teste, redireciona somente a versão candidata
  declarada no manifesto, falha sem fallback e nunca pode entrar em
  imagem/configuração de produção nem alterar pins antigos.
- Não rodar `release.sh`, criar tags, publicar no JSR ou fazer push sem pedido
  explícito.
