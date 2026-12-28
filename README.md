# FIT.AI Alunos — treinos-app

App mobile (Expo + React Native + TypeScript) para alunos FIT.AI. Destaques: a aba **Corridas**, com corrida guiada **por distância** (GPS ou cronômetro) e **por ciclos** (temporizador intervalado Correr/Caminhar), o suporte opcional a **cinta de frequência cardíaca Bluetooth** com zonas de batimento e o **histórico local** das corridas. Com conta FIT.AI (login pela API), a aba **Treinos** mostra os planos de treino e registra as sessões.

> **Importante:** a cinta cardíaca usa Bluetooth LE (`react-native-ble-plx`), que é um módulo nativo. Por isso o app **não roda mais no Expo Go** e o Bluetooth **não funciona em simuladores/emuladores**. Use um **development build** (dev client) instalado num **celular físico**.

## Pré-requisitos

- Node.js 20+ (testado com Node 24)
- pnpm (`corepack enable` habilita o pnpm que vem com o Node) — npm também funciona
- Um celular físico Android ou iOS
- Para build local: Android Studio (Android SDK + JDK 17) e/ou Xcode no macOS. Sem eles, use o EAS Build (nuvem)

## Instalação

```bash
pnpm install
cp .env.example .env   # opcional: só é necessário para login e para a aba Treinos
```

## Development build (dev client)

O projeto usa [Continuous Native Generation](https://docs.expo.dev/workflow/continuous-native-generation/): as pastas `android/` e `ios/` **não são versionadas**; são geradas a partir do `app.json` (plugins como `react-native-ble-plx`, `expo-location` e `react-native-maps`). Não edite essas pastas à mão.

### Opção A — build local (celular conectado via USB)

```bash
npx expo run:android   # ou: pnpm android  (gera android/, compila e instala o dev client)
npx expo run:ios --device   # ou: pnpm ios  (requer macOS + Xcode e uma conta Apple para assinar)
```

Android: ative a "Depuração USB" nas opções de desenvolvedor. iOS: ative o "Modo de desenvolvedor" no iPhone.

### Opção B — EAS Build (na nuvem, sem Android Studio/Xcode)

O `eas.json` já tem o perfil `development` (`developmentClient: true`, distribuição interna).

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure          # só na primeira vez (vincula o projeto ao expo.dev)
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios   # requer conta Apple Developer
```

Ao terminar, abra o link/QR code do build no celular e instale o app. No iOS, registre o aparelho antes com `npx eas-cli@latest device:create`.

### Rodando o app no dev client

Depois de instalar o dev client (só precisa recompilar quando mudar dependência nativa ou `app.json`):

```bash
npx expo start          # abre o Metro em modo dev client
```

Abra o app **FIT.AI Alunos** instalado no celular e escaneie o QR code (ou escolha o servidor na lista). Celular e computador precisam estar na mesma rede; se não estiverem, use `npx expo start --tunnel`.

## Conta e treinos (API)

O app usa a API [`bootcamp-treinos`](https://github.com/fullstackclubeducacao/bootcamp-treinos) (Fastify + better-auth) definida em `EXPO_PUBLIC_API_URL`.

- **Login obrigatório ou visitante:** sem sessão, o app abre na tela de login. Dá para entrar, criar conta ou tocar em **Continuar como visitante** (corridas, cinta e histórico funcionam sem API). A escolha de visitante fica salva; o login continua acessível pelo Perfil.
- **Sessão persistente:** o better-auth do backend autentica por cookie (`better-auth.session_token`, assinado). O app guarda esse cookie no `expo-secure-store` e o reenvia no header `Cookie` (com `credentials: 'omit'`, para o cookie jar nativo não interferir). Ao abrir, a sessão é validada em `get-session`; sem rede, o app entra com o último usuário salvo.
- **Expiração:** qualquer resposta 401 apaga a sessão e volta para o login com o aviso "Sua sessão expirou".
- **Servidor fora do ar ou sem URL:** a tela de login mostra o problema (com "Tentar de novo") e o modo visitante segue disponível.
- **Treinos:** lista os planos (ativo/inativo), os dias da semana de cada plano e os exercícios do dia (séries, repetições e descanso). No dia de treino, **Iniciar treino** cria a sessão e **Concluir treino** marca como concluída. Telas com carregando, vazio, erro e puxar para atualizar.

### Endpoints usados

| Método | Caminho | Uso |
| --- | --- | --- |
| POST | `/api/auth/sign-up/email` | Criar conta (`{ name, email, password }`) |
| POST | `/api/auth/sign-in/email` | Entrar (`{ email, password }`) |
| GET | `/api/auth/get-session` | Validar a sessão salva (`{ session, user }` ou `null`) |
| POST | `/api/auth/sign-out` | Sair (revoga a sessão no servidor) |
| GET | `/` | Verificar se o servidor responde (tela de login) |
| GET | `/me` | Dados físicos do usuário no Perfil (ou `null`) |
| GET | `/workout-plans` | Planos com dias e exercícios |
| GET | `/workout-plans/:planId` | Dias do plano (com contagem de exercícios) |
| GET | `/workout-plans/:planId/days/:dayId` | Exercícios e sessões do dia |
| POST | `/workout-plans/:planId/days/:dayId/sessions` | Iniciar sessão (409 se o dia já tem sessão; 422 se o plano está inativo) |
| PATCH | `/workout-plans/:planId/days/:dayId/sessions/:sessionId` | Concluir sessão (`{ completedAt }`) |
| POST | `/runs` | Enviar uma corrida (`RunSession` sem id) |
| GET | `/runs` | Histórico da conta (sem trajeto) |
| GET | `/runs/:runSessionId` | Detalhe com o trajeto (`null` no app se 404) |
| DELETE | `/runs/:runSessionId` | Apagar uma corrida da conta (404 = já apagada) |
| GET | `/me/hr-profile` | Perfil de FC da conta |
| PUT | `/me/hr-profile` | Salvar o perfil de FC (`{ age, maxHr, restingHr }`) |

### Rodando o backend para o app

- Rode a API com `PORT=8080`: a porta padrão dela (8081) é a mesma do Metro.
- Em celular físico, use o IP da máquina em `EXPO_PUBLIC_API_URL` (ex.: `http://192.168.0.10:8080`).
- **Sair revoga a sessão no servidor** só se a origem do app for confiável para o better-auth: deixe `BETTER_AUTH_URL` igual à `EXPO_PUBLIC_API_URL` ou inclua essa URL em `BETTER_AUTH_TRUSTED_ORIGINS` (variável do backend, separada por vírgula). Caso contrário, o servidor recusa (403) e o app apaga a sessão só no aparelho.

## GPS na corrida por distância

Na corrida por distância, o app usa `expo-location` para medir **distância e ritmo reais**: distância acumulada (Haversine entre pontos), ritmo atual (janela móvel de 30 s), ritmo médio e tempo, ao vivo. Ao atingir a distância-alvo, o app vibra, toca um som (se ligado na configuração) e conclui a corrida.

- **Filtros:** pontos com precisão pior que 25 m são descartados; deslocamentos menores que 3 m (tremor parado) só contam quando acumulam; saltos com velocidade acima de 12 m/s são descartados (após 3 saltos seguidos, o app reancora sem somar distância). Movimento durante a pausa não conta.
- **Permissão:** a tela de execução explica o uso e pede a localização **em primeiro plano** (`Permitir localização`). Se o usuário recusar, ou se a localização do aparelho estiver desligada, a corrida segue **só com o cronômetro**, como antes; há atalho para os ajustes quando a permissão estiver bloqueada.
- **Bateria:** o GPS só fica ligado na tela de execução e é desligado ao terminar a corrida; a tela fica acordada (`expo-keep-awake`).
- **Segundo plano (tela apagada):** depois de liberar a localização, a tela de execução oferece `Permitir em segundo plano` ("Permitir Sempre" no iOS; "Permitir o tempo todo" nos ajustes do Android 11+). Com ela, o GPS roda numa task (`Location.startLocationUpdatesAsync` + `expo-task-manager`) que continua medindo com a tela bloqueada ou com o app em segundo plano; no Android aparece a notificação **"Corrida em andamento"** (serviço em primeiro plano) enquanto a corrida estiver ativa. Se a permissão for recusada, o app usa só o rastreio em primeiro plano (`watchPositionAsync`): com o app em segundo plano os pontos param e o trecho volta a contar ao retornar. A task é encerrada ao terminar/parar a corrida ou fechar a tela, e se encerra sozinha se receber posições sem uma corrida aberta.
- **Simulador/emulador:** dá para testar com localização simulada (Android Emulator → Extended controls → Location; iOS Simulator → Features → Location).

| Plataforma | Permissão | Uso |
| --- | --- | --- |
| Android | `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION` | GPS com o app aberto |
| Android | `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_LOCATION` | GPS com a tela apagada (com notificação) |
| iOS | `NSLocationWhenInUseUsageDescription` | GPS com o app aberto |
| iOS | `NSLocationAlwaysAndWhenInUseUsageDescription` + `UIBackgroundModes: location` | GPS com a tela bloqueada |

Configurado em `app.json` pelo config plugin do `expo-location` (`isIosBackgroundLocationEnabled`, `isAndroidBackgroundLocationEnabled`, `isAndroidForegroundServiceEnabled`). O GPS em segundo plano só funciona no development build (não no Expo Go).

## Mapa do trajeto

Durante a corrida por distância, um mapa mostra o trajeto ao vivo (linha dos pontos de GPS aceitos pelos filtros, quebrada nas pausas). O trajeto é salvo com a corrida e aparece no **detalhe do histórico** e no resumo final.

- **Biblioteca:** `react-native-maps` (Apple Maps no iOS, Google Maps no Android).
- **iOS:** usa Apple Maps, sem chave.
- **Android:** precisa de uma chave do **Maps SDK for Android** (Google Cloud Console → APIs e serviços → ative "Maps SDK for Android" → Credenciais → Criar chave de API; recomenda-se restringi-la ao pacote `com.fitai.alunos` + SHA-1 do certificado). Coloque em `GOOGLE_MAPS_API_KEY` no `.env` (builds locais) ou como variável de ambiente do projeto no EAS (expo.dev → projeto → Environment variables, nome `GOOGLE_MAPS_API_KEY`) e **gere o dev build de novo** — a chave entra no `AndroidManifest.xml` pelo `app.config.ts`. Em build local, se a pasta `android/` já existir, regenere-a antes (`npx expo prebuild --platform android --clean` e depois `npx expo run:android`): o `run:android` reaproveita o projeto nativo existente, e um app sem a chave no manifesto fecha ao abrir o mapa. Use o mesmo `.env` no build e no Metro (o Metro informa ao app se há chave).
- **Sem chave:** o app funciona normalmente; no Android o mapa simplesmente não aparece e a corrida mostra só os números.
- **Armazenamento:** o trajeto é simplificado (Douglas–Peucker com tolerância de 4 m, aumentada se passar de 1.500 pontos) e as coordenadas são arredondadas para ~1 m antes de salvar, numa chave própria por corrida (a lista do histórico fica pequena). Corridas antigas, sem trajeto, continuam abrindo normalmente.

## Histórico de corridas

Cada corrida concluída ou encerrada (nos dois modos) é salva **no aparelho** (AsyncStorage): data/hora, tipo, duração, distância e ritmo (quando houver GPS) e resumo de FC (quando houver cinta). Acesse em **Corridas → Histórico**: lista da mais recente para a mais antiga (puxe para atualizar), detalhe ao tocar e opção de apagar (no detalhe ou com toque longo na lista).

**Com login, as corridas também vão para a sua conta** (`/runs` da API), sempre com o aparelho primeiro:

- A corrida é salva no aparelho ao terminar e, logado, enviada em seguida (`POST /runs`). Sem conexão ela fica marcada como "Só no aparelho" e é enviada na próxima sincronização (ao abrir o app, entrar na conta, terminar outra corrida ou abrir o histórico). Corridas feitas como visitante são enviadas para a conta no próximo login; as feitas com uma conta logada só vão para essa conta (outra conta que entrar no aparelho não as vê nem as recebe).
- Depois do envio, o registro local passa a usar o id (uuid) da API. Se a resposta do `POST` se perder, o reenvio reconhece a corrida já gravada (mesmo tipo e início em `GET /runs`) e não a duplica. Por isso a lista da conta (`GET /runs`) e o aparelho se mesclam pelo id, sem duplicar, e a lista fica em cache para uso offline. O detalhe busca `GET /runs/:id` para trazer o trajeto do mapa (corridas de outro aparelho incluídas).
- Apagar uma corrida da conta chama `DELETE /runs/:id` e depois remove do aparelho. Sem conexão, a corrida da conta não é apagada (senão voltaria na próxima sincronização).
- O limite de 500 corridas no aparelho descarta primeiro as que já estão na conta; as que só existem no aparelho são preservadas.
- Visitante vê só as corridas do aparelho que não pertencem a uma conta. Sessão expirada (401) leva ao login, como no resto do app.

## Cinta cardíaca (Bluetooth)

Funciona com **qualquer cinta BLE que siga o perfil padrão Heart Rate** — serviço `0x180D`, característica Heart Rate Measurement `0x2A37` —, como Magene H64/H303, Polar H9/H10, Garmin HRM, Wahoo TICKR etc. Não usa SDK proprietário. A cinta é **opcional**: sem ela as corridas funcionam normalmente.

### Como parear

1. Vista a cinta (umedeça os eletrodos) — a maioria só liga com contato com a pele.
2. **Não** pareie pelas configurações de Bluetooth do sistema; o app conecta direto.
3. No app: **Perfil → Conectar cinta** (ou o atalho "Conectar cinta" na tela da corrida) → **Procurar**.
4. Aceite as permissões de Bluetooth e toque na sua cinta na lista.
5. O app lembra o último dispositivo e **reconecta sozinho** ao abrir o app ou se a conexão cair (estado "Reconectando…"). Use **Esquecer cinta** para trocar de aparelho.

### Permissões

| Plataforma | Permissão | Por quê |
| --- | --- | --- |
| Android 12+ | `BLUETOOTH_SCAN` (com `neverForLocation`), `BLUETOOTH_CONNECT` | Procurar e conectar à cinta, sem usar localização |
| Android ≤ 11 | `ACCESS_FINE_LOCATION` | Exigência do sistema para escanear BLE nessas versões (também usada pelo GPS) |
| iOS | `NSBluetoothAlwaysUsageDescription` (+ `NSBluetoothPeripheralUsageDescription` para iOS antigos) | Texto exibido no pedido de permissão |

Tudo é configurado em `app.json` pelo config plugin do `react-native-ble-plx` e por `ios.infoPlist`.

### Zonas de frequência cardíaca

Em **Perfil → Zonas de frequência cardíaca**, informe a idade (FCmax estimada = 220 − idade) **ou** a FC máxima medida (tem prioridade) e, opcionalmente, a FC de repouso. Com FC de repouso, as zonas usam a FC de reserva (Karvonen).

Logado, o perfil fica salvo na conta (`GET/PUT /me/hr-profile`) e no aparelho, numa cópia separada por conta (ao sair, o perfil da conta deixa de aparecer). Ao entrar, vale o perfil da conta; se a conta ainda não tem perfil, o do visitante neste aparelho é enviado. Alterações feitas sem conexão ficam no aparelho e são enviadas na próxima vez.

| Zona | % da FCmax |
| --- | --- |
| Z1 Muito leve | 50–60% |
| Z2 Leve | 60–70% |
| Z3 Moderada | 70–80% |
| Z4 Forte | 80–90% |
| Z5 Máxima | 90–100% |

Para ajustar faixas, cores ou rótulos, edite `HR_ZONES` em `src/features/heartRate/engine/zones.ts`.

Durante a corrida (distância e ciclos) aparecem o BPM atual e a zona (cor + rótulo). No resumo final: BPM médio, BPM máximo e tempo em cada zona. Só conta o tempo com o treino rodando (pausa não conta); quedas de conexão maiores que 5 s não inflam o tempo em zona.

## Variáveis de ambiente

| Variável | Descrição |
| --- | --- |
| `EXPO_PUBLIC_API_URL` | URL base da API `bootcamp-treinos` (ex.: `http://192.168.0.10:8080`). Habilita login e a aba Treinos. |
| `GOOGLE_MAPS_API_KEY` | Opcional. Chave do Maps SDK for Android, lida no build (ver [Mapa do trajeto](#mapa-do-trajeto)). Exige novo dev build ao mudar. |

- Em dispositivo físico, use o IP da sua máquina na rede local (não `localhost`).
- A variável é opcional: sem ela o app só oferece o modo visitante, e as corridas funcionam normalmente (são client-side).
- Após alterar o `.env`, reinicie o Metro (`npx expo start -c`).

## Scripts

| Comando | O que faz |
| --- | --- |
| `pnpm start` | Inicia o Metro (dev client) |
| `pnpm android` / `pnpm ios` | Compila e instala o dev client (`expo run:*`) |
| `pnpm test` | Testes unitários (Jest) |
| `pnpm typecheck` | Checagem de tipos (TypeScript estrito) |
| `pnpm lint` | ESLint (config Expo) |

## Estrutura

```
src/
  app/                      # rotas (expo-router)
    (tabs)/                 # Início, Treinos, Corridas, Perfil
      treinos/              # planos, dias e exercícios (API)
      corridas/             # escolha e configuração das corridas
        historico/          # histórico local e detalhe da corrida
    execucao/               # telas de execução (ciclos / distância)
    cinta.tsx               # modal de pareamento da cinta
    login.tsx               # login/registro (ou continuar como visitante)
    entrar.tsx              # o mesmo login, aberto como modal pelo visitante
  features/runs/
    engine/                 # lógica pura: fases, timer intervalado, cronômetro, GPS (distância/ritmo), trajeto
    gps/                    # task de localização em segundo plano (expo-task-manager)
    history/                # serialização e repositório local do histórico
    api/ sync/              # client de /runs e sincronização local ↔ conta
    hooks/                  # useIntervalTimer, useStopwatch, useGpsTracker, useNow, feedback
    components/             # UI das corridas
  features/heartRate/
    engine/                 # lógica pura: zonas, parser 0x2A37, time-in-zone
    ble/                    # BleManager, UUIDs e permissões
    hooks/ components/      # gravação das leituras e UI de FC
  features/workouts/        # client tipado de treinos, parsers e formatação (dias da semana, sessões)
  features/account/         # parsers de auth e de /me
  services/                 # cliente HTTP, cookies da sessão (better-auth), auth, repositório de corridas
  hooks/                    # useApiQuery (carregando/erro/refresh), useApiHealth
  contexts/                 # AuthContext, HeartRateContext (cinta), HrProfileContext
  components/ theme/ utils/ config/
```

## Como funciona o temporizador

Todo o tempo é **derivado de timestamps** (`Date.now()`), nunca de contadores incrementados a cada tick. O `setInterval` serve só para redesenhar a tela. Assim não há desvio acumulado, e ao voltar do background o estado é recalculado (inclusive avançando várias fases, se for o caso). A lógica fica em `src/features/runs/engine` (sem React, coberta por testes) e é exposta à UI pelo hook `useIntervalTimer`.
