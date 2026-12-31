# Plano

Uma fase por vez. Cada uma tem o texto para colar no Claude Code e o que conferir antes de seguir.

```
celular ou computador
   app/ (GitHub Pages, sem nenhum dado)
        |  código da família + pedido
        v
   Apps Script (doPost)
        |
        v
   planilha Google particular
```

## Fase 1: ligar o projeto ao Google

**Concluída em 30/12/2026** (v1.4).

> Leia o CLAUDE.md, docs/dados.md e a Fase 1 do docs/plano.md. Me ajude a ligar a pasta apps-script ao meu projeto do Apps Script com o clasp, sem enviar nada ainda. Depois compare o que está publicado com o que está aqui.

- Confirmar na documentação do clasp os comandos da versão instalada.
- Baixar primeiro numa pasta temporária e comparar. O que está no Google é a referência; se houver diferença, perguntar.
- Atenção ao `appsscript.json`: o acesso está como `ANYONE_ANONYMOUS` ("Qualquer pessoa"), igual ao publicado. Mudar isso e publicar muda quem abre a página.
- O clasp pode baixar o `.gs` com final `.js`. Manter um padrão só, para não duplicar arquivo no Google.
- Corrigir a leitura de fotos sem código e criar um teste: a função do gatilho deve ter nome terminado em `_` (o navegador não consegue chamar) ou conferir o gatilho de verdade.

**Conferir:** testes passam e a página publicada abre como antes.

## Fase 2: API

**Concluída em 30/12/2026** (v1.5). O formato final da API está em `docs/dados.md`.

> Faça a Fase 2 do docs/plano.md.

- `doPost(e)` recebe JSON `{acao, codigo, pedido, quem, dados}` (detalhes em `docs/dados.md`) e responde JSON `{ok, valor}` ou `{ok: false, erro}`. O Apps Script não escolhe o status HTTP, então o erro vai no corpo.
- O app envia com `Content-Type: text/plain`, para o navegador não fazer a consulta prévia (CORS), que o Apps Script não responde.
- Código sempre no corpo do pedido, nunca no endereço.
- Lista fechada de ações. Nada de chamar função pelo nome recebido.
- Limitar tentativas de código errado com `CacheService`.
- Ação `versao`: devolve um número que muda a cada gravação, para o app só baixar a árvore quando ela mudou. Edição feita direto na planilha também precisa contar.
- Gravar só as linhas alteradas, com trava, e guardar quem, quando e o que mudou numa aba `Historico`.
- Manter `doGet` e a página atual funcionando até a Fase 4 terminar.

O app no GitHub só consegue chamar a API se o acesso for "Qualquer pessoa". A proteção passa a ser o código: ele precisa ser longo e aleatório. Criar `gerarCodigos()`, que grava os dois nas Propriedades e não os mostra no log.

**Conferir:** testes de acesso, de cada ação e de gravação. Fazer cópia de segurança da planilha antes do primeiro teste real.

## Fase 3: aplicativo

**Concluída em 30/12/2026.** Conferida com a planilha. A instalação e o teste no celular ficaram para a Fase 4.

> Faça a Fase 3 do docs/plano.md, começando pela tela Família com os dados fictícios. Me mostre antes de seguir para as outras.

- HTML, CSS e JavaScript puros em `app/`, sem etapa de montagem. Separar em módulos: dados, cálculos (parentesco, antepassados, repetidos), telas e organograma.
- Levar as telas que já existem: Família, Organograma (leque), Antepassados, Descendentes e Revisar, com busca, inclusão, edição e junção.
- Celular primeiro, com as abas embaixo. No computador, usar a largura toda.
- `manifest.webmanifest` com o nome "Família em Dia", os ícones de `app/icones/` e service worker, para instalar e abrir sem internet. O service worker guarda só os arquivos do app, nunca as respostas da API.
- Primeira tela: endereço da API e código. Ficam só no aparelho.
- Guardar a árvore no aparelho (IndexedDB) para consulta sem internet, com um botão "Sair e apagar deste aparelho".
- Escapar todo texto vindo da planilha antes de pôr na tela.
- Testes de parentesco com casos de primos que casaram entre si.

**Conferir:** no celular e no computador, com dados fictícios e depois com a planilha.

## Fase 4: publicar

**No ar desde 31/12/2026,** instalado e conferido no celular. Servidor na v1.6, com os nomes dos livros na propriedade `LIVROS`.

> Faça a Fase 4 do docs/plano.md.

1. Procurar dado real em todos os arquivos **e em todo o histórico do Git**: nomes, IDs, endereços, códigos.
2. Decidir onde publicar (veja abaixo).
3. Publicar só a pasta `app/`, por GitHub Actions.
4. Instalar no celular: no Android, Chrome > menu > Instalar app; no iPhone, Safari > Compartilhar > Adicionar à Tela de Início.
5. Testar numa janela anônima: sem código, nenhum nome aparece.

## Decisões

1. **Onde publicar.** No plano gratuito do GitHub, o Pages só funciona com repositório público. Opções: assinar o GitHub Pro e manter o código privado, ou tornar o repositório público, já que nele não há dados da família. Nos dois casos o endereço do app fica aberto na internet, mas sem código não mostra ninguém. **Decidido em 30/12/2026: este repositório, público, sem nada que identifique a família ou o dono.**
2. **Quem vai usar.** Só ele ou também a família. Se for a família, resolver o item 3 antes de distribuir o código de leitura.
3. **Pessoas vivas.** Sugestão: quem tem só leitura vê os vivos sem data de nascimento, notas e local, e menores aparecem só como "filho" ou "filha". O corte deve ser feito no servidor. Quem não tem falecimento registrado e nasceu há menos de 110 anos, ou está sem data, conta como vivo.
4. **Loja de aplicativos.** Não é necessária: o PWA instala direto do navegador.

## Feito depois da fase 4

- Parentesco entre duas pessoas quaisquer: botão "Parentesco com…" na tela Família
- Aviso de versão nova, com o botão Atualizar (`app/js/atualizacao.js`), igual ao do Séries
- Cópia semanal da planilha: executar `ativarCopiaSemanal()` uma vez no editor

## Ideias para depois

- Exportar em GEDCOM, o formato que o FamilySearch e outros programas leem
- Foto da pessoa e da página do livro
- Mapa dos lugares de origem
