# Redesign de Interiores com IA

Aplicação web para redesenho de ambientes com IA: geração/edição global de
cena com o Gemini ("Nano Banana Pro") e correções pontuais por marcação
(pincel/retângulo/laço) com o Flux Fill.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- `react-konva` para o canvas de marcação (zoom, pan, pincel, retângulo, laço)
- `sharp` para metadados/DPI e conversão final de exportação
- `localStorage` para o histórico da sessão (versões, undo/redo)
- Todas as chamadas externas (Gemini, Flux Fill) passam por API routes no
  servidor — as chaves nunca são expostas ao frontend.

## Configuração

1. Copie `.env.example` para `.env.local` e preencha as chaves:

   ```bash
   cp .env.example .env.local
   ```

   - `GEMINI_API_KEY` — chave da API do Gemini (obrigatória).
   - `GEMINI_MODEL` — modelo principal de imagem (padrão: `gemini-3-pro-image-preview`).
   - `GEMINI_DRAFT_MODEL` — opcional; modelo alternativo mais rápido/barato
     (ex.: `gemini-3.1-flash-image`) usado quando o checkbox "Modo rascunho"
     está marcado na interface. Deixe vazio para sempre usar `GEMINI_MODEL`.
   - `BFL_API_KEY` — chave da API do Flux Fill (Black Forest Labs), usada nas
     correções pontuais sem imagem de referência.

2. Instale as dependências e rode o servidor de desenvolvimento:

   ```bash
   npm install
   npm run dev
   ```

3. Abra [http://localhost:3000](http://localhost:3000).

## Fluxo da aplicação

Tela única: painel de controles à esquerda (380px) e canvas à direita.

1. **Imagem base** — arraste uma foto do ambiente (JPG/PNG/WEBP). Se passar
   de 7MB, é redimensionada automaticamente no navegador antes do envio.
2. **Instruções** — descreva as mudanças desejadas; estilo, paleta e
   iluminação são campos opcionais.
3. **Imagens de referência** — envie elementos a inserir (arte, móveis…),
   cada um com um rótulo curto e onde aplicar. O prompt final numera as
   imagens na ordem de envio (Imagem 1 = cena base, Imagem 2+ = referências)
   e sempre preserva geometria, ponto de fuga e iluminação.
4. **Gerar** — chama o Gemini em resolução de trabalho (2K).

### Correção por marcação

Sobre a imagem gerada, use pincel, retângulo ou laço poligonal para marcar
uma área. Ao fechar a marcação, um popover pede o que precisa ser ajustado
e permite anexar uma referência local:

- **Sem referência** → Flux Fill (máscara PNG preto/branco nas dimensões
  exatas da imagem; branco = editar, preto = preservar).
- **Com referência** → Gemini (o Flux Fill não aceita imagem de referência),
  enviando a cena com a área marcada destacada em vermelho e instruindo o
  modelo a alterar apenas aquela região.

Cada correção cria uma nova versão no histórico — nunca sobrescreve.

### Histórico

Tira de miniaturas com uma versão por geração/correção. Clicar restaura;
desfazer/refazer navegam a linha do tempo. A sessão é persistida no
`localStorage` a cada geração.

### Exportação

"Renderizar em alta resolução" reenvia a versão aprovada ao Gemini pedindo
saída 4K sem alterar composição, cor ou elementos. Em seguida, escolha
tamanho físico (cm) e DPI — a app calcula os pixels finais, grava a
densidade nos metadados com `sharp` e exporta PNG ou JPG (q95, sRGB),
mostrando dimensões em px e tamanho de impressão em cm antes do download.

## Notas de implementação

- Erros de API retornam mensagens legíveis; falhas de rede (não erros de
  aplicação) são reexecutadas automaticamente até 2 vezes.
- O estado da sessão é salvo no `localStorage` antes de qualquer chamada às
  APIs, para nunca perder trabalho em caso de falha.
- O Flux Fill é assíncrono: a rota `/api/inpaint` faz polling a cada 1s por
  até 120s antes de desistir.
