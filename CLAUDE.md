# Família em Dia

Aplicativo pessoal da árvore genealógica: consultar, completar e descobrir parentescos. Responda sempre em português.

## Situação

- **Hoje (v1.6):** página da web em Apps Script (`apps-script/`), com os dados numa planilha Google particular, e a API que o aplicativo vai usar. Já está publicada. O aplicativo novo está no ar em https://registroslab.github.io/familia-em-dia/ e é publicado sozinho quando `app/` muda no `main`. Fases 1 a 4 concluídas.
- **Meta:** aplicativo instalável no celular e no computador (PWA), com a interface em `app/`, no GitHub Pages. Este repositório é público. O Apps Script passa a ser só a API. A planilha continua sendo o lugar dos dados.
- O caminho está em `docs/plano.md`, dividido em fases. Faça uma fase por vez e pare no fim de cada uma para o dono conferir.

Leia também `docs/dados.md` antes de mexer em qualquer coisa que leia ou grave a planilha. Se existirem, leia também `privado/contexto.md` (IDs e andamento da pesquisa) e `privado/problemas-conhecidos.md`.

## Regras que não mudam

1. **Nenhum dado real no repositório, que é público.** Vale também para o nome, o sobrenome, o e-mail e o trabalho do dono. A árvore tem pessoas vivas e crianças. Nomes, datas, IDs de planilha ou pasta, endereço do app publicado e códigos de acesso ficam fora do código, dos testes, dos commits, das issues e dos prints. O que for particular vai em `privado/`, que o Git ignora. Antes de todo commit, confira `git status` e `git diff --staged`.
2. **Testes e prévia usam só `testes/dados.json`,** que é uma família inventada.
3. **IDs e códigos em Propriedades do script.** O `CONFIG` guarda só o nome da chave. Nunca peça que o dono cole um código ou uma senha na conversa.
4. **Dado da árvore só muda com fonte.** Registre a fonte em `notas` e a dúvida em `conferir`. Nomes se repetem muito, porque as famílias casaram entre si: nome igual não prova que é a mesma pessoa. Compare pais, cônjuge e datas.
5. **Antes de alterar a planilha em lote:** cópia de segurança, mostrar ao dono o que vai mudar, gravar, reler e comparar.
6. **Peça confirmação antes de** `clasp push`, publicar versão nova, tornar o repositório público ou mudar quem pode acessar o app.

## Como o dono trabalha

- Mudanças pequenas e pontuais. Altere só o que foi pedido e aponte o resto no fim, sem corrigir por conta própria.
- `.gs`: cabeçalho com título, versão, mês e linhas `+` do que mudou; linha alterada recebe `// + NOVO`; função auxiliar termina em `_`; seções separadas por faixas `// ====`.
- `.html` do Apps Script: o que mudou vai só no histórico, sem marcador linha a linha. Comentários espalhados já travaram um web app dele.
- Explique o que ele precisa fazer no Google com o caminho dos menus.
- Mudança que grava na planilha ou mexe no acesso: sugira uma segunda revisão com um modelo mais forte (`/model`).

## Comandos

| Comando | O que faz |
|---|---|
| `npm run teste` | testa as funções do servidor com a família fictícia |
| `npm run previa` | abre a página atual em http://127.0.0.1:8123, sem tocar na planilha |
| `npm run previa:app` | abre o aplicativo novo em http://127.0.0.1:8124, com a família fictícia |
| `clasp pull` / `clasp push` | baixa / envia o Apps Script. Rode em `apps-script/` |

`clasp push` substitui todos os arquivos do projeto no Google. Rode `clasp pull` antes e confira a diferença com `git diff`.

## Nome e ícone

- Na tela e no ícone do celular: **Família em Dia**, com acento. Em pasta, repositório, endereço e chaves de armazenamento: `familia-em-dia`.
- É irmão do Casa em Dia e do Séries em Dia. Os três podem ficar no mesmo endereço do GitHub, então use o prefixo `familia-em-dia:` em tudo que guardar no aparelho.
- Ícones em `app/icones/`: pinheiro em camadas, fundo `#F5B83D`, traço `#292B27`, pontas arredondadas e o visto que identifica a linha. O `maskable` é o do Android; o `apple-touch-icon`, do iPhone.
- Os nomes dos livros não entram no código: vêm da propriedade `LIVROS`.

## Visual

Segue o guia comum aos três apps "em Dia", `docs/identidade-visual.md`. O que é próprio da Família: principal `#12402f`, destaque `#f5b83d`, cartões em forma de folha e Young Serif só no nome da pessoa em foco. É projeto pessoal: não use identidade visual de empresa. A página antiga em `apps-script/` mantém o visual anterior. No organograma, só o leque: ele pediu para retirar as outras visões.

Saiu do projeto a pedido dele: montar a árvore de novo a partir do OCR dos livros. Isso recriaria cadastros repetidos. Não traga de volta.
