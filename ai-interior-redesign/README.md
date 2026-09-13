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

## Acesso (login e senha)

Toda a aplicação exige sessão — inclusive as rotas de API, que é onde as chaves
pagas são gastas. Sem login, `/api/generate` e as demais respondem 401, então
não adianta chamá-las direto.

- **Usuários** ficam em `APP_USERS`, no formato `usuario:senha`, separados por
  vírgula. Não há banco de dados: para adicionar ou remover alguém, edite a
  variável de ambiente e faça um novo deploy.
- **Sessão** é um cookie `HttpOnly` assinado com HMAC-SHA256 (`AUTH_SECRET`),
  válido por 12 horas. Como é assinado, um cookie forjado ou expirado é
  rejeitado sem precisar guardar estado no servidor.
- Se a sessão expirar durante o uso, o trabalho em andamento é salvo no
  `localStorage` antes do redirecionamento e volta assim que o usuário logar.

**Limitações conscientes desse modelo**, para você decidir se bastam:

- As senhas ficam em texto puro na variável de ambiente. Quem consegue lê-las
  já teria acesso às chaves de API, que valem mais — mas por isso mesmo **use
  uma senha exclusiva desta aplicação**, nunca uma que você reutiliza.
- Não há cadastro, recuperação de senha nem confirmação por e-mail.
- Há apenas um atraso de 0,6s a cada tentativa errada. Isso encarece ataques de
  força bruta, mas **não é um limitador de taxa de verdade** — em ambiente
  serverless, um contador em memória não funciona entre instâncias. Se a
  aplicação for ficar exposta e movimentada, vale colocar um serviço de rate
  limiting na frente.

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

### No celular

A interface é responsiva e a marcação funciona por toque:

- O painel de controles vira uma gaveta — botão **"Ajustes"** abre, **"Ver imagem"**
  fecha. Ao gerar, ele fecha sozinho para revelar o resultado.
- **Um dedo** desenha (ou arrasta a imagem, na ferramenta "Mover").
- **Dois dedos** dão zoom e movem a imagem, em qualquer ferramenta.
- No laço, use o botão **"Fechar marcação"** (o duplo clique do desktop é
  impraticável no toque).
- Tocar na área de upload abre a câmera ou a galeria do aparelho.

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

## Publicando na web (Vercel)

A aplicação vive em uma subpasta deste repositório, então há um ajuste
importante na configuração:

1. Em [vercel.com/new](https://vercel.com/new), importe este repositório.
2. **Root Directory**: mude para `ai-interior-redesign`. Sem isso o build falha,
   porque a raiz do repositório não é um projeto Next.js.
3. Em **Environment Variables**, adicione `GEMINI_API_KEY`, `BFL_API_KEY`,
   `APP_USERS` (ex.: `lino:MinhaSenha123`) e `AUTH_SECRET`
   (gere com `openssl rand -base64 32`).
4. Ainda em variáveis, para o plano gratuito adicione também:
   - `FLUX_TIMEOUT_MS=55000` — cabe dentro do limite de 60s de execução.
   - `NEXT_PUBLIC_MAX_UPLOAD_MB=3` — cabe dentro do limite de 4,5MB por
     requisição (o base64 infla a imagem em ~33%).
5. Deploy.

### Limites a considerar

- **Tempo de execução**: as rotas declaram `maxDuration = 60`, o teto do plano
  gratuito. Gerações 4K e correções demoradas podem estourar; planos pagos
  aceitam até 300s (ajuste `maxDuration` e `FLUX_TIMEOUT_MS` juntos).
- **Tamanho da requisição**: a cena base e todas as imagens de referência vão
  no mesmo POST. Muitas referências grandes somadas estouram o limite de 4,5MB
  mesmo com cada uma dentro do cap individual.
- Se esses limites incomodarem, hospede em um servidor Node comum (Railway,
  Render, Fly.io, VPS) com `npm run build && npm start` — lá não há limite de
  corpo nem de duração, e os padrões do código (120s, 7MB) valem integralmente.

### Custos

Ambas as APIs são pagas por imagem gerada. Consulte os preços atuais em
[ai.google.dev/pricing](https://ai.google.dev/pricing) e [bfl.ai](https://bfl.ai).
O login impede que estranhos consumam suas chaves, mas **não há limite de uso
por usuário**: quem tem a senha pode gerar quantas imagens quiser. Mantenha um
alerta de orçamento na conta do Google.

## Notas de implementação

- Erros de API retornam mensagens legíveis; falhas de rede (não erros de
  aplicação) são reexecutadas automaticamente até 2 vezes.
- O estado da sessão é salvo no `localStorage` antes de qualquer chamada às
  APIs, para nunca perder trabalho em caso de falha.
- O Flux Fill é assíncrono: a rota `/api/inpaint` faz polling a cada 1s por
  até 120s antes de desistir.
