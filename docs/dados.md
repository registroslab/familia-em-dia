# Dados

Os dados ficam numa planilha Google. Tudo é gravado como texto.

## Aba Pessoas

| Coluna | Conteúdo |
|---|---|
| `id` | `P` + 5 números. Nunca muda nem é reaproveitado |
| `nome`, `titulo` | `titulo` é o tratamento: Capitão, Tenente |
| `nasc`, `falec` | `dd/mm/aaaa` ou `aaaa` |
| `local`, `notas` | lugar e observações, com a fonte |
| `pais` | **id da união** dos pais (`U…`), não de uma pessoa |
| `origem` | `Livro` ou `Família`. Quem é `Livro` não pode ser removido pela página |
| `editado` | `sim` se o cadastro já foi mexido depois da importação |
| `conferir` | dúvida em aberto. Alimenta a tela Revisar |
| `paginas` | páginas dos livros. `N` na frente é o segundo livro. Os nomes ficam na propriedade `LIVROS` |
| `chaves` | uso interno da importação antiga. Preserve |

## Aba Unioes

`id` (`U` + 5 números), `a`, `b` (pessoas; `b` pode ser vazio), `ordem` (1º, 2º casamento), `data`, `lugar`, `origem`, `editado`, `paginas`.

Filho aponta para a união (`Pessoas.pais` = `Unioes.id`). Assim, meios-irmãos ficam em uniões diferentes.

## Outras abas

| Aba | Conteúdo |
|---|---|
| Inconsistencias | divergências entre livros e registros: pagina, quem, o que o livro traz, leitura provável, conferido na foto |
| Unificados | cadastros repetidos que saíram, com a coluna "unido a" |
| Textos | OCR das páginas dos livros. Uso particular: os livros têm direitos autorais |
| Inicio | apresentação da planilha |
| Historico | criada na primeira gravação da v1.5: `quando`, `quem`, `acao`, `id`, `nome`, `campo`, `antes`, `depois`. Cadastro novo ou retirado vai inteiro, em JSON |

## O que precisa continuar verdade

- toda `pais` existe em Unioes; `a` e `b` existem em Pessoas
- `a` é diferente de `b`, e o mesmo casal não aparece em duas uniões
- ninguém é ancestral de si mesmo
- o mesmo antepassado pode aparecer por vários caminhos. Isso é normal nesta família e não é erro

## Contrato atual do servidor

| Função | Quem pode |
|---|---|
| `obterDados(codigo)` | dono, leitura e edição |
| `salvarPessoa(codigo, d)` | dono e edição |
| `adicionarParente(codigo, d)` | dono e edição. `d.tipo`: `pais`, `filho`, `irmao`, `conjuge` |
| `mesclarPessoas(codigo, ficaId, saiId)` | dono e edição |
| `removerPessoa(codigo, id)` | dono e edição |

`obterDados` devolve `{p, u, eu, edita, dono}`; `p` e `u` são listas de listas, para o arquivo ficar menor. A ordem dos campos está na própria função.
As funções que alteram devolvem os dados completos outra vez.

## API do aplicativo

`POST` no endereço do app, com `Content-Type: text/plain` e corpo JSON `{acao, codigo, pedido, quem, dados}`. `pedido` é obrigatório nas ações que alteram: um número único, de 8 a 64 letras, números ou hífens (`crypto.randomUUID()` serve). Ao tentar de novo depois de um erro, o aplicativo manda **o mesmo** `pedido`: se já foi gravado, o servidor só devolve a árvore. Ele lembra os últimos 50. `quem` é opcional: o nome que a pessoa informou no aparelho, sem conferência, só para o histórico.
Responde `{ok: true, valor}` ou `{ok: false, erro}`. O erro começa com `CODIGO:` quando falta o código ou ele está errado, e com `BLOQUEADO:` depois de tentativas demais.

| Ação | `dados` | `valor` |
|---|---|---|
| `versao` | — | texto que muda a cada alteração, inclusive as feitas direto na planilha |
| `dados` | — | o mesmo de `obterDados`, com `versao` e `livros` |
| `salvarPessoa` | `id`, `nome` e os campos a trocar | dados completos |
| `adicionarParente` | igual ao da página | dados completos |
| `mesclarPessoas` | `fica`, `sai` | dados completos |
| `removerPessoa` | `id` | dados completos |

A `versao` pode mudar mais uma vez logo depois de uma gravação, quando o Google atualiza a data do arquivo. O aplicativo só baixa a árvore outra vez.

## Acesso

- `CODIGO_LEITURA`: só consulta. `CODIGO_EDICAO`: também altera.
- O dono entra sem código só quando o Google informa o e-mail de quem abriu. Com acesso "Qualquer pessoa" isso pode falhar, e no app do GitHub não existe: lá o dono também usa código. A API nunca aceita o dono sem código.
- Códigos errados demais em pouco tempo bloqueiam a entrada por alguns minutos.
- `gerarCodigos()`, executado pelo editor, troca os dois códigos.
