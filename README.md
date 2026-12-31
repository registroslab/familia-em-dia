# Família em Dia

Aplicativo pessoal de árvore genealógica.

- `apps-script/`: página atual e regras do servidor (Google Apps Script)
- `app/`: aplicativo novo, publicado em https://registroslab.github.io/familia-em-dia/
- `docs/`: plano e formato dos dados
- `testes/`: testes com uma família fictícia

**Este repositório não contém dados de pessoas reais.** Eles ficam numa planilha particular.

## Começar

Precisa de [Node.js](https://nodejs.org) 20 ou mais novo, Git e Claude Code.

```
npm run teste
npm run previa       # página atual
npm run previa:app   # aplicativo novo
```

O passo a passo do desenvolvimento está em [docs/plano.md](docs/plano.md).

## Propriedades do script

No Apps Script: Configurações do projeto > Propriedades do script.

| Chave | Valor |
|---|---|
| `PASTA_FOTOS_ID` | pasta com as fotos das páginas |
| `PLANILHA_ID` | planilha da árvore, só se o projeto não foi criado dentro dela |
| `LIVROS` | nomes dos dois livros, separados por <code>&#124;</code>, o das fotos primeiro |
| `CODIGO_LEITURA` | código para consultar |
| `CODIGO_EDICAO` | código para consultar e alterar |
| `VERSAO_DADOS` | contador de gravações, preenchido sozinho |
| `PEDIDOS_FEITOS` | últimos pedidos do aplicativo, preenchido sozinho |
| `ULTIMO_ID_P`, `ULTIMO_ID_U` | maior id já usado, preenchidos sozinhos. Não apague |

`gerarCodigos()`, executado pelo editor, preenche os dois códigos.
