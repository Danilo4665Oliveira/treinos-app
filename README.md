# FIT.AI Alunos — treinos-app

App mobile (Expo + React Native + TypeScript) para alunos FIT.AI. Destaque desta versão: a aba **Corridas**, com corrida guiada **por distância** (cronômetro) e **por ciclos** (temporizador intervalado Correr/Caminhar).

## Pré-requisitos

- Node.js 20+ (testado com Node 24)
- pnpm (`corepack enable` habilita o pnpm que vem com o Node) — npm também funciona
- App **Expo Go** instalado no celular ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) / [iOS](https://apps.apple.com/app/expo-go/id982107779)), na versão compatível com o Expo SDK 58

## Instalação

```bash
pnpm install
cp .env.example .env   # opcional: só é necessário para login/registro
```

## Executando

```bash
npx expo start
```

- **Expo Go (Android):** abra o Expo Go e escaneie o QR code exibido no terminal.
- **Expo Go (iOS):** escaneie o QR code com a câmera do iPhone e toque na notificação para abrir no Expo Go.
- Celular e computador precisam estar na mesma rede. Se não estiverem, use `npx expo start --tunnel`.

## Variáveis de ambiente

| Variável | Descrição |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | URL base da API `bootcamp-treinos-api` (ex.: `http://192.168.0.10:8080`). |

- Em dispositivo físico, use o IP da sua máquina na rede local (não `localhost`).
- A variável é opcional: sem ela o app roda em modo convidado e as corridas funcionam normalmente (são 100% client-side nesta versão).
- Após alterar o `.env`, reinicie o Metro (`npx expo start -c`).

## Scripts

| Comando | O que faz |
| --- | --- |
| `pnpm start` | Inicia o Metro / Expo |
| `pnpm test` | Testes unitários (Jest) |
| `pnpm typecheck` | Checagem de tipos (TypeScript estrito) |
| `pnpm lint` | ESLint (config Expo) |

## Estrutura

```
src/
  app/                      # rotas (expo-router)
    (tabs)/                 # Início, Treinos, Corridas, Perfil
      corridas/             # escolha e configuração das corridas
    execucao/               # telas de execução (ciclos / distância)
    login.tsx               # login/registro (opcional)
  features/runs/
    engine/                 # lógica pura: fases, timer intervalado, cronômetro
    hooks/                  # useIntervalTimer, useStopwatch, useNow, feedback
    components/             # UI das corridas
  services/                 # cliente HTTP, auth (better-auth), repositório de corridas
  contexts/                 # AuthContext
  components/ theme/ utils/ config/
```

## Como funciona o temporizador

Todo o tempo é **derivado de timestamps** (`Date.now()`), nunca de contadores incrementados a cada tick. O `setInterval` serve só para redesenhar a tela. Assim não há desvio acumulado, e ao voltar do background o estado é recalculado (inclusive avançando várias fases, se for o caso). A lógica fica em `src/features/runs/engine` (sem React, coberta por testes) e é exposta à UI pelo hook `useIntervalTimer`.
