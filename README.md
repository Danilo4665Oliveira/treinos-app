# FIT.AI Alunos — treinos-app

App mobile (Expo + React Native + TypeScript) para alunos FIT.AI. Destaques: a aba **Corridas**, com corrida guiada **por distância** (GPS ou cronômetro) e **por ciclos** (temporizador intervalado Correr/Caminhar), o suporte opcional a **cinta de frequência cardíaca Bluetooth** com zonas de batimento e o **histórico local** das corridas.

> **Importante:** a cinta cardíaca usa Bluetooth LE (`react-native-ble-plx`), que é um módulo nativo. Por isso o app **não roda mais no Expo Go** e o Bluetooth **não funciona em simuladores/emuladores**. Use um **development build** (dev client) instalado num **celular físico**.

## Pré-requisitos

- Node.js 20+ (testado com Node 24)
- pnpm (`corepack enable` habilita o pnpm que vem com o Node) — npm também funciona
- Um celular físico Android ou iOS
- Para build local: Android Studio (Android SDK + JDK 17) e/ou Xcode no macOS. Sem eles, use o EAS Build (nuvem)

## Instalação

```bash
pnpm install
cp .env.example .env   # opcional: só é necessário para login/registro
```

## Development build (dev client)

O projeto usa [Continuous Native Generation](https://docs.expo.dev/workflow/continuous-native-generation/): as pastas `android/` e `ios/` **não são versionadas**; são geradas a partir do `app.json` (plugins `expo-dev-client` e `react-native-ble-plx`). Não edite essas pastas à mão.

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

## GPS na corrida por distância

Na corrida por distância, o app usa `expo-location` para medir **distância e ritmo reais**: distância acumulada (Haversine entre pontos), ritmo atual (janela móvel de 30 s), ritmo médio e tempo, ao vivo. Ao atingir a distância-alvo, o app vibra, toca um som (se ligado na configuração) e conclui a corrida.

- **Filtros:** pontos com precisão pior que 25 m são descartados; deslocamentos menores que 3 m (tremor parado) só contam quando acumulam; saltos com velocidade acima de 12 m/s são descartados (após 3 saltos seguidos, o app reancora sem somar distância). Movimento durante a pausa não conta.
- **Permissão:** a tela de execução explica o uso e pede a localização **em primeiro plano** (`Permitir localização`). Se o usuário recusar, ou se a localização do aparelho estiver desligada, a corrida segue **só com o cronômetro**, como antes; há atalho para os ajustes quando a permissão estiver bloqueada.
- **Bateria:** o GPS só fica ligado na tela de execução e é desligado ao terminar a corrida; a tela fica acordada (`expo-keep-awake`).
- **Background:** o rastreamento é só em primeiro plano. Se o app for para o background, os pontos param e o trecho volta a contar quando o app retorna (a distância desse intervalo é somada em linha reta, se passar nos filtros).
- **Simulador/emulador:** dá para testar com localização simulada (Android Emulator → Extended controls → Location; iOS Simulator → Features → Location).

| Plataforma | Permissão |
| --- | --- |
| Android | `ACCESS_FINE_LOCATION` / `ACCESS_COARSE_LOCATION` |
| iOS | `NSLocationWhenInUseUsageDescription` |

Configurado em `app.json` pelo config plugin do `expo-location`.

## Histórico de corridas

Cada corrida concluída ou encerrada (nos dois modos) é salva **no aparelho** (AsyncStorage): data/hora, tipo, duração, distância e ritmo (quando houver GPS) e resumo de FC (quando houver cinta). Acesse em **Corridas → Histórico**: lista da mais recente para a mais antiga, detalhe ao tocar e opção de apagar (no detalhe ou com toque longo na lista). A interface `RunRepository` já tem uma implementação via API para quando o backend expuser `/runs`.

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
| `EXPO_PUBLIC_API_URL` | URL base da API `bootcamp-treinos-api` (ex.: `http://192.168.0.10:8080`). |

- Em dispositivo físico, use o IP da sua máquina na rede local (não `localhost`).
- A variável é opcional: sem ela o app roda em modo convidado e as corridas funcionam normalmente (são 100% client-side nesta versão).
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
      corridas/             # escolha e configuração das corridas
        historico/          # histórico local e detalhe da corrida
    execucao/               # telas de execução (ciclos / distância)
    cinta.tsx               # modal de pareamento da cinta
    login.tsx               # login/registro (opcional)
  features/runs/
    engine/                 # lógica pura: fases, timer intervalado, cronômetro, GPS (distância/ritmo)
    history/                # serialização e repositório local do histórico
    hooks/                  # useIntervalTimer, useStopwatch, useGpsTracker, useNow, feedback
    components/             # UI das corridas
  features/heartRate/
    engine/                 # lógica pura: zonas, parser 0x2A37, time-in-zone
    ble/                    # BleManager, UUIDs e permissões
    hooks/ components/      # gravação das leituras e UI de FC
  services/                 # cliente HTTP, auth (better-auth), repositório de corridas, storage
  contexts/                 # AuthContext, HeartRateContext (cinta), HrProfileContext
  components/ theme/ utils/ config/
```

## Como funciona o temporizador

Todo o tempo é **derivado de timestamps** (`Date.now()`), nunca de contadores incrementados a cada tick. O `setInterval` serve só para redesenhar a tela. Assim não há desvio acumulado, e ao voltar do background o estado é recalculado (inclusive avançando várias fases, se for o caso). A lógica fica em `src/features/runs/engine` (sem React, coberta por testes) e é exposta à UI pelo hook `useIntervalTimer`.
