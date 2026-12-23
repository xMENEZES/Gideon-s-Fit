# Importação de treino por planilha

## O que é

Botão **Importar planilha** no cabeçalho do treino (o mesmo do "Novo protocolo"). A pessoa baixa o modelo, preenche (ou cola o treino que já tem), envia o arquivo, **revisa e corrige** o que veio e salva. O treino salvo vira o protocolo ativo e o atual vai para o histórico, como no "Novo protocolo".

**Sem IA**, por decisão do dono do produto: a leitura é por regras, é gratuita, instantânea, sempre igual para o mesmo arquivo e os dados de saúde não saem do sistema. Por isso a Política de Privacidade não muda.

Quem usa: o profissional (treino do aluno e "Meu plano") e o Uso pessoal ("Editar plano"). Aluno de time não vê o botão (quem monta o plano dele é o profissional). A dieta entra numa segunda etapa.

## O modelo de planilha

`public/modelos/modelo-treino-gideons-fit.xlsx`, gerado por `node scripts/generate-import-templates.mjs` a partir de `src/lib/import/workout-columns.json`. Os títulos e as descrições das colunas vêm desse arquivo, que o leitor também usa: **mudou uma coluna, rode o script de novo**.

- Aba **Treino**: linha 1 com os títulos (obrigatórios com " *"), linha 2 com a **descrição de cada coluna** (quebra a linha e aparece inteira), duas linhas fixas ao rolar, coluna Tipo com sugestões (Força, Cardio, Resistência, Funcional, HIIT...), aceitando qualquer outro texto e colunas de texto já no formato Texto (sem isso o Excel transforma "8-12" em data).
- Aba **Como preencher**: tabela com cada coluna, se é obrigatória, para que serve e exemplos, mais um treino de exemplo.
- O .xlsx é montado à mão (XML + zip) no script porque a versão gratuita da SheetJS não grava formatação. Conferido no LibreOffice (abre sem reparo, descrições inteiras).

| Coluna | Obrigatória |
|---|---|
| Dia, Exercício | sempre |
| Séries, Repetições | quando o exercício é feito em séries e repetições |
| Minutos ou Km | quando é feito por tempo ou distância (pelo menos um) |
| Tipo, Carga, Descanso, Vídeo, Observação | não (em branco é aceito) |

## Regras da leitura (`src/lib/import/workout-import.ts`)

- **Títulos:** procurados nas 20 primeiras linhas; precisam ao menos de Dia e Exercício. Aceita outros nomes comuns (Reps, Obs, Peso, Intervalo...), sem diferenciar acento e maiúsculas, e as colunas em qualquer ordem.
- **Linha de descrição** do modelo é ignorada; linhas vazias também.
- **Dia** escrito só na primeira linha vale para as de baixo. Dia com uma letra só ("A") vira "Treino A" (o app pede pelo menos 2 letras). Linhas do mesmo dia separadas por outro dia são juntadas.
- **Tipo** é texto livre (Força, Resistência, Funcional, HIIT, Mobilidade...) e vira a **etiqueta** do exercício (`exercises.category`, até 40 caracteres), mostrada no cartão. O **jeito de registrar** (`kind`) é outra coisa: Força/Hipertrofia/Musculação dizem séries e repetições, Cardio/Aeróbico dizem tempo ou distância; nos demais tipos (ou em branco) vale o que foi preenchido: Séries/Repetições = séries e repetições; só Minutos/Km = tempo ou distância. "f" e "c" viram Força e Cardio.
- **Conversões:** "3x12" numa coluna só vira 3 séries de 12; "4 séries" vira 4; vírgula decimal ("12,5"); descanso em "90", "90s", "1:30", "1'30", "2 min".
- **Repetições que o Excel virou data** (planilha própria, fora do modelo) geram aviso para corrigir.
- A conferência de cada exercício é a **mesma do formulário** (`exerciseSchema`), na revisão e de novo no servidor; o banco confere outra vez.
- Nomes parecidos com o catálogo (erro de digitação, acento, plural) ganham o botão "Usar "..." (do catálogo)".

## Segurança

- Arquivo até **900 KB** (abaixo do limite de 1 MB das Server Actions, sem mudar a configuração), só `.xlsx`, `.xls` e `.csv`, com o **tipo real conferido** (não só a extensão).
- `.xlsx`: o tamanho descompactado declarado no zip é conferido antes de abrir (máximo 20 MB), contra "bomba de zip". Leitura limitada a 2.100 linhas e 40 colunas.
- Fórmulas não são executadas: só o valor já calculado que o Excel guardou é lido.
- O arquivo é lido em memória e descartado; nada é guardado.
- A gravação é a função `import_workout_protocol` (migração `0044`), com as permissões de quem chama (RLS), as cotas e a trava da data de início valendo: só quem monta o plano (o profissional nos alunos dele e no plano próprio; o Uso pessoal no plano próprio). Tudo numa transação.
- Biblioteca de leitura: SheetJS 0.20.3, instalada do endereço oficial (`cdn.sheetjs.com`): a versão do registro do npm está parada na 0.18.5. Para atualizar, troque a URL no `package.json` (o Dependabot não acompanha).

## Onde está

`src/lib/import/` (colunas, leitura do arquivo, regras e testes), `src/lib/actions/import.ts`, `src/components/shared/import-workout-dialog.tsx` (no `protocol-header.tsx`), `scripts/generate-import-templates.mjs`, migração `0044` e `supabase/tests/import_workout_probe.sql`.

## Tipo do treino fora da importação

A mesma etiqueta (`category`, migração `0044`) aparece no formulário de exercício ("Tipo de exercício (opcional)", com sugestões e qualquer outro texto) e no cartão. As funções que copiam exercícios (novo protocolo duplicando o atual, aplicar e salvar modelo) levam o tipo junto. Treinos antigos e o gerador de treino ficam sem tipo (o cartão do cardio continua mostrando "Cardio").
