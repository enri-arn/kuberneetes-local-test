# Cosa stiamo costruendo, pezzo per pezzo

Un contatore: apri una pagina, premi un pulsante, il numero sale e resta salvato.
L'applicazione è piccolissima apposta. Tutto il resto serve a farla girare **come un'applicazione vera**: con un nome su internet, HTTPS, segreti fuori dal codice, più ambienti e dati che sopravvivono ai riavvii.

Stato al 22 dicembre 2026.

**Indice**
1. [La mappa](#1-la-mappa)
2. [Il viaggio di un clic](#2-il-viaggio-di-un-clic)
3. [Come nasce il certificato](#3-come-nasce-il-certificato)
4. [Come viaggiano i segreti](#4-come-viaggiano-i-segreti)
5. [I mattoni di Kubernetes](#5-i-mattoni-di-kubernetes)
6. [Gli attrezzi sul tuo PC](#6-gli-attrezzi-sul-tuo-pc)
7. [I tre ambienti](#7-i-tre-ambienti)
8. [Dove sta ogni file](#8-dove-sta-ogni-file)
9. [Se qualcosa non va](#9-se-qualcosa-non-va)
10. [Cosa è finto, cosa manca, cosa pulire](#10-cosa-è-finto-cosa-manca-cosa-pulire)

---

## 1. La mappa

```text
INTERNET
┌──────────────────────┐   ┌──────────────────────┐   ┌──────────────────┐
│     Squarespace      │   │      Cloudflare      │   │    Let's Encrypt │
│ qui hai comprato     │   │ risponde alle domande│   │ rilascia il      │
│ e rinnovi il dominio │   │ DNS su arvet.info    │   │ certificato      │
└──────────────────────┘   └──────────────────────┘   └──────────────────┘
        |                        ^        ^              ^
        └── delega: "chiedete ───┘        |              |
            a Cloudflare"       record TXT della         | richiesta del
                                sfida (cert-manager)     | certificato
════════════════════════════════════════════════════════════════════════
IL TUO PC  (Docker Desktop)
  Browser  ── https://dev.arvet.info ──> 127.0.0.1:443

┌────────────────────────────────────────────────────────────────────┐
│  CLUSTER KUBERNETES (kind, 3 nodi)                                 │
│                                                                    │
│  Envoy (Gateway)   riceve HTTPS e smista in base al nome           │
│     |          ^                                                   │
│     |          └── certificato ── cert-manager                     │
│     |                                  ^                           │
│     |                                  | token Cloudflare          │
│     v  namespace dev e prod            |                           │
│  ┌────────────────────────────┐        |                           │
│  │ frontend  nginx + Angular  │        |                           │
│  │    |  richieste /api       │   External Secrets Operator        │
│  │    v                       │        |          |                │
│  │ backend   NestJS  <────────┼─ token ┘          | legge          │
│  │    |                       │                   v                │
│  │    v                       │                OpenBao             │
│  │ volume    counter.txt      │               (i segreti)          │
│  └────────────────────────────┘                                    │
└────────────────────────────────────────────────────────────────────┘
```

Ci sono tre storie che si intrecciano: **il clic** (sezione 2), **il certificato** (sezione 3) e **i segreti** (sezione 4).

---

## 2. Il viaggio di un clic

Scrivi `https://dev.arvet.info` e premi Invio. Ecco chi interviene, nell'ordine.

```text
browser → DNS → 127.0.0.1:443 → Docker Desktop → Service → Envoy → Service frontend
        → Pod nginx → (/api) Service backend → Pod NestJS → volume → counter.txt
```

### 2.1 Il browser
Il programma che fa la richiesta. Deve sapere due cose: **a quale indirizzo IP** andare, e **se fidarsi** di chi risponde.

### 2.2 Il dominio `arvet.info` e Squarespace
- **Dominio:** un nome leggibile al posto di un numero. Non si compra per sempre: si affitta un anno alla volta.
- **Registrar:** il negozio autorizzato a vendere domini. Il tuo è **Squarespace**: lì paghi il rinnovo e lì sta scritto *chi risponde* per il dominio.
- **Registro:** l'ente che gestisce tutti i `.info`. Squarespace gli comunica le tue scelte.
- **Nameserver:** i server che conoscono gli indirizzi di un dominio. Su Squarespace hai scritto che quelli di `arvet.info` sono `diana.ns.cloudflare.com` e `leif.ns.cloudflare.com`. Questa è la **delega**.

A cosa ci serve: senza un dominio tuo non puoi avere un certificato vero.

### 2.3 Il DNS e Cloudflare
- **DNS:** la rubrica di internet. Traduce `dev.arvet.info` in un indirizzo IP.
- **Resolver:** il "centralino" che il tuo PC interroga (quello del tuo provider, oppure `1.1.1.1`). Chiede in giro e **ricorda** la risposta per un tempo detto **TTL**. Per questo un cambio non si vede subito.
- **Cloudflare:** qui fa solo da server DNS del tuo dominio (piano Free). Ha un'**API**, cioè un modo per far creare record a un programma.

| Record | Nome | Valore | A cosa serve |
|---|---|---|---|
| `A` | `dev` | `127.0.0.1` | porta `dev.arvet.info` al tuo PC |
| `A` | `prod` | `127.0.0.1` | porta `prod.arvet.info` al tuo PC |
| `TXT` | `@` | `v=spf1 -all` | **SPF**: nessuno spedisce mail da questo dominio |
| `TXT` | `_dmarc` | `v=DMARC1; p=reject; ...` | **DMARC**: rifiuta le mail che lo fingono |
| `TXT` | `*._domainkey` | `v=DKIM1; p=` | **DKIM**: nessuna firma mail valida |
| `TXT` | `_acme-challenge...` | (temporaneo) | la prova per il certificato, sezione 3 |

- **DNS only** (nuvola grigia): Cloudflare risponde alla domanda e basta. Con la nuvola arancione il traffico passerebbe da Cloudflare, che non può raggiungere il tuo PC.
- **DNSSEC:** firma delle risposte DNS. È spento; l'hai disattivato prima di cambiare nameserver. Si può riattivare da Cloudflare.

### 2.4 `127.0.0.1`
Significa "questo computer". Il nome è pubblico, ma ognuno che lo apre finisce sul **proprio** PC: l'app la raggiungi solo tu.

Una **porta** è il numero dello sportello su quel computer: `443` è quello di HTTPS (se lo ometti nell'indirizzo, il browser usa questo), `80` di HTTP.

### 2.5 Docker Desktop e il cluster
- **Docker Desktop:** programma che fa girare container sul tuo PC.
- **Cluster Kubernetes:** un gruppo di macchine (**nodi**) che eseguono container come se fossero una sola.
- **kind:** modo di creare un cluster in cui ogni nodo è, a sua volta, un container. Il tuo ha 3 nodi: `desktop-control-plane` (il cervello) e `desktop-worker`, `desktop-worker2` (dove girano le app).

Docker Desktop fa da ponte: quello che nel cluster è un `LoadBalancer` diventa raggiungibile su `localhost`.

### 2.6 Il Service `LoadBalancer` di Envoy
La porta d'ingresso del cluster: riceve su `443` (e `8090`) e passa al Pod di Envoy. Non lo scrivi tu: lo crea Envoy Gateway quando applichi il Gateway.

Docker Desktop non apre porte aggiunte a un Service già esistente: in quel caso si cancella il Service e il controller lo ricrea.

### 2.7 Gateway API, Envoy Gateway ed Envoy
Sono tre cose diverse:

| Pezzo | Cos'è | Analogia |
|---|---|---|
| **Gateway API** | un vocabolario standard di Kubernetes per descrivere l'ingresso | il modulo da compilare |
| **Envoy Gateway** | il controller che legge quei moduli e configura il proxy | l'impiegato che li applica |
| **Envoy** | il proxy che riceve davvero il traffico (Pod `envoy-envoy-gateway-system-ingresso-...`) | il portiere |

Gli oggetti:
- **GatewayClass** `eg`: "i Gateway di questa classe li gestisce Envoy Gateway".
- **Gateway** `ingresso`: "ascolta su queste porte". Ha due **listener**: `http` (8090) e `https` (443, con il certificato).
- **HTTPRoute** `counter-frontend` (una in `dev`, una in `prod`): "le richieste per **questo nome** vanno a **questo Service**". È dentro il chart Helm.

Un nome senza route risponde `404`.

Esisteva anche **Ingress**, il meccanismo più vecchio; il suo controller più diffuso (`ingress-nginx`) è stato ritirato nel 2026, per questo usiamo Gateway API.

### 2.8 HTTPS, TLS e certificato
- **HTTPS** = HTTP dentro un canale cifrato (**TLS**).
- Il **certificato** è la carta d'identità del sito: "questa chiave pubblica appartiene a `dev.arvet.info`", firmata da un'autorità di cui il browser si fida.
- La **chiave privata** corrisponde a quella pubblica, ce l'ha solo il server e non va mai condivisa.
- **Terminate:** Envoy decifra qui. Da Envoy ai Pod si prosegue in HTTP semplice, dentro il cluster.

### 2.9 Il frontend: nginx e Angular
- **Angular:** il framework con cui è scritta la pagina. Una volta compilato sono solo file (HTML, JavaScript, CSS) che girano **nel browser**.
- **nginx:** un server web. Nel Pod del frontend fa due lavori:
  1. consegna i file di Angular (`location /`);
  2. inoltra le richieste `/api/...` al backend (`location /api/`), togliendo `/api`.
- **Service `counter-frontend`:** il nome stabile davanti ai Pod del frontend. L'HTTPRoute punta a lui; Envoy lo usa per sapere quali Pod esistono e parla direttamente con loro.

Lo stesso Service è di tipo `LoadBalancer`, per questo ogni ambiente ha anche un indirizzo diretto (8080, 8082, 8083), senza passare da Envoy.

### 2.10 Il Service del backend
`counter-backend` è di tipo `ClusterIP`: raggiungibile **solo da dentro** il cluster. nginx lo chiama per nome (`http://counter-backend:3000/`), e il nome lo traduce **CoreDNS**, il DNS interno. Un nome corto vale nel proprio namespace: il frontend di `dev` parla con il backend di `dev`.

### 2.11 Il backend: NestJS
- **NestJS:** framework per scrivere servizi in Node.js.
- Due operazioni: `GET /counter` legge il numero, `POST /counter/increment` lo aumenta di uno.
- Legge il percorso del file dalla variabile `COUNTER_FILE`.
- **Un solo Pod**, con strategia `Recreate` (spegne il vecchio prima di accendere il nuovo): due copie scriverebbero sullo stesso file.

### 2.12 Il volume e `counter.txt`
La cosa più semplice di tutte: un file di testo con dentro un numero.

- Il disco di un container sparisce con lui. Per conservare il file serve un volume.
- **PVC** (`counter-data`): la richiesta "mi servono 100 MiB".
- **PV:** il disco che viene assegnato a quella richiesta.
- **StorageClass** `standard`: come vengono creati i dischi (qui, una cartella su uno dei nodi).
- Il volume è montato in `/app/data` nel Pod del backend.

---

## 3. Come nasce il certificato

```text
1. cert-manager ──"voglio un certificato per dev e prod"──────────> Let's Encrypt
2. Let's Encrypt ──"dimostralo: crea un record TXT con questo testo"──> cert-manager
3. cert-manager ──crea il record (usando il token)──────────────> Cloudflare
4. cert-manager ──controlla con 1.1.1.1 che il record si veda
5. Let's Encrypt ──legge il record: il dominio è tuo────────────> rilascia il certificato
6. cert-manager ──salva certificato e chiave nel Secret─────────> arvet-info-prod-tls
7. Envoy ──usa il Secret per HTTPS
```

| Pezzo | Cos'è |
|---|---|
| **Let's Encrypt** | autorità che rilascia certificati gratis, validi 90 giorni |
| **ACME** | il protocollo per chiederli senza intervento umano |
| **DNS-01** | il tipo di prova: un record `TXT`. Il cluster non deve essere raggiungibile da internet |
| **cert-manager** | il programma nel cluster che fa tutto e rinnova prima della scadenza |
| **ClusterIssuer** | *a chi* chiedere e *come* provare (`letsencrypt-staging`, `letsencrypt-prod`) |
| **Certificate** | *cosa* vuoi: i nomi e il Secret dove salvarli |
| **CertificateRequest, Order, Challenge** | i passaggi intermedi; si guardano quando qualcosa si blocca |
| **staging** | la palestra di Let's Encrypt: certificati non accettati dai browser, limiti larghi |

I tre Pod di cert-manager: `cert-manager` (lavora), `webhook` (controlla che gli oggetti che applichi siano validi), `cainjector` (distribuisce i certificati interni che servono al webhook).

Due dettagli tuoi:
- Il controllo del passo 4 usa `1.1.1.1` e `8.8.8.8` (in `platform/cert-manager-values.yaml`), perché il DNS del cluster ricordava i vecchi nameserver.
- I nomi nei certificati finiscono in un registro pubblico (**Certificate Transparency**).

---

## 4. Come viaggiano i segreti

Un **segreto** è un valore che non deve stare nel codice: una password, un token. Ne hai due: `API_TOKEN` del contatore (finto) e il **token API di Cloudflare** (vero).

```text
          tu: bao kv put
                 │
                 ▼
        ┌──────────────────┐   1. "sono l'account external-secrets"
        │     OpenBao      │<──────────────────────────────┐
        │ secret/counter/  │   2. verifica col cluster      │
        │ secret/cert-mgr/ │──3. token di 1 ora, sola ─────>│
        └──────────────────┘      lettura            ┌──────┴───────┐
                                                     │     ESO      │
                                                     └──────┬───────┘
                                        4. crea/aggiorna    │
                                                            ▼
                              Secret counter-secret      → Pod backend (variabile d'ambiente)
                              Secret cloudflare-api-token → cert-manager
```

In Git c'è solo il **percorso** (`counter/dev`), mai il valore.

### 4.1 OpenBao (come Azure Key Vault)
| Pezzo | Cos'è |
|---|---|
| **OpenBao** | archivio di segreti, versione open source di Vault; Pod `openbao-0`, dati su un volume da 1 GiB |
| **KV v2** | il "cassetto" `secret/`, a percorsi, che conserva le versioni precedenti |
| **init** | fatto una volta: crea la chiave di sblocco e il token `root` |
| **sealed / unseal** | dopo ogni riavvio è sigillato (Pod `0/1`) finché non gli dai la chiave |
| **token root** | può tutto; si usa solo per amministrare |
| **policy** | cosa si può fare: `counter-read` e `certmanager-read`, sola lettura |
| **Kubernetes auth + ruolo `eso`** | chi ha quelle policy: l'account di servizio di ESO |

La chiave e il token `root` stanno in `openbao-init.json` nella tua cartella utente. **Senza quel file i dati non si recuperano.**

### 4.2 External Secrets Operator (ESO)
| Pezzo | Cos'è |
|---|---|
| **ESO** | il fattorino: legge da OpenBao e scrive Secret di Kubernetes |
| **ClusterSecretStore** `openbao` | *come* raggiungere OpenBao (vale per tutti i namespace) |
| **ExternalSecret** | *quale* valore copiare in *quale* Secret, e ogni quanto rileggerlo |
| **ServiceAccount** | l'identità di un Pod dentro il cluster, usata al posto di una password |

I tre Pod: `external-secrets` (lavora), `webhook` (valida gli oggetti), `cert-controller` (cura il certificato del webhook).

Se cambi un valore in OpenBao, ESO aggiorna il Secret; il Pod lo legge solo dopo un riavvio (`kubectl rollout restart`).

### 4.3 Sealed Secrets (solo nel namespace `default`)
Il primo sistema provato. `kubeseal` cifra il segreto sul tuo PC; il file `SealedSecret` cifrato può stare in Git; un controller in `kube-system` lo decifra nel cluster. Vale per un solo nome e namespace. La sua chiave è salvata in `sealed-secrets-key-backup.yaml`, nella cartella utente.

### 4.4 Secret e ConfigMap
- **ConfigMap:** configurazione non riservata (il percorso del file del contatore).
- **Secret:** stessa idea per valori riservati. È codificato in **base64, che non è cifratura**: chi può leggerlo nel cluster lo decodifica.

---

## 5. I mattoni di Kubernetes

### 5.1 Quelli dell'applicazione
| Pezzo | Cos'è |
|---|---|
| **immagine** | il pacchetto con il programma e ciò che gli serve |
| **container** | un'immagine in esecuzione |
| **Pod** | l'unità minima di Kubernetes: di solito un container. Si può perdere in ogni momento |
| **Deployment** | "voglio N copie di questo Pod": le ricrea, fa rollout e rollback |
| **ReplicaSet** | creato dal Deployment, uno per versione; tiene il numero di Pod |
| **StatefulSet** | come un Deployment, per programmi con un disco e un nome fisso (OpenBao) |
| **Service** | nome e indirizzo stabili davanti a Pod che cambiano |
| **label / selector** | le etichette con cui Service e Deployment riconoscono i propri Pod |
| **readiness probe** | "puoi ricevere traffico?" Se no, il Service non ti manda richieste |
| **liveness probe** | "sei bloccato?" Se sì, il container viene riavviato |
| **requests / limits** | CPU e memoria garantite / massime |
| **namespace** | una stanza separata: stessi nomi, oggetti diversi (`dev`, `prod`) |

### 5.2 Come si estende Kubernetes
- **CRD:** insegna al cluster un tipo nuovo (`Gateway`, `Certificate`, `ExternalSecret`).
- **Controller / operatore:** il programma che osserva quegli oggetti e agisce.

Il principio di tutto: **tu descrivi quello che vuoi, un controller lavora finché la realtà coincide**.

### 5.3 I pezzi di sistema (ci sono già, non li gestisci)
| Pezzo | Cosa fa |
|---|---|
| **kube-apiserver** | lo sportello: ogni comando `kubectl` passa da qui |
| **etcd** | il database dove il cluster ricorda tutto |
| **kube-scheduler** | decide su quale nodo va un Pod |
| **kube-controller-manager** | i controller di base (Deployment, ecc.) |
| **kubelet** | su ogni nodo, avvia i container e fa le probe |
| **kube-proxy** | fa funzionare gli indirizzi dei Service |
| **kindnet** | la rete tra i Pod |
| **CoreDNS** | il DNS interno (`counter-backend`, `openbao.openbao`) |
| **local-path-provisioner** | crea i volumi per la StorageClass `standard` |
| **RBAC** | chi può fare cosa nel cluster |

---

## 6. Gli attrezzi sul tuo PC

| Attrezzo | A cosa serve |
|---|---|
| **Dockerfile** | la ricetta di un'immagine. Il backend: compila con Node ed esegue. Il frontend: compila Angular e copia i file in nginx |
| **`docker build`** | crea l'immagine (`counter-backend:1.0`, `counter-frontend:1.2`). Restano sul tuo PC, non in un archivio online |
| **`kubectl`** | il telecomando del cluster |
| **YAML / manifest** | i file in cui descrivi quello che vuoi |
| **Helm** | installa applicazioni fatte di tanti YAML |
| **chart** | i modelli (`helm/counter/`) |
| **values** | i valori che riempiono i modelli; `helm/env/*.yaml` cambiano per ambiente |
| **release / revision** | un'installazione del chart / ogni sua modifica, a cui si può tornare |
| **Argo CD** | legge il repository su GitHub e allinea il cluster (**GitOps**) |
| **Application** | "questa cartella del repository va in questo namespace": `counter-dev` (automatica, con self-heal), `counter-prod` (Sync a mano) |
| **Git** | la storia dei file |
| **GitHub** | la copia online del repository |

Release Helm installate: `eg` (Envoy Gateway), `openbao`, `external-secrets`, `cert-manager`, `argocd`. Le release `counter` di `dev` e `prod` sono un residuo: ora le gestisce Argo CD, che usa il chart solo per generare gli YAML. Su quegli ambienti non si usa più `helm upgrade`.

```text
commit + push ──> GitHub <──legge── Argo CD ──applica──> dev, prod
```

---

## 7. I tre ambienti

| | `default` | `dev` | `prod` |
|---|---|---|---|
| Gestito da | `kubectl apply` | Argo CD (automatico) | Argo CD (Sync a mano) |
| Indirizzo HTTPS | — | `https://dev.arvet.info` | `https://prod.arvet.info` |
| Indirizzo diretto | `localhost:8080` | `localhost:8082` | `localhost:8083` |
| Pod frontend | 2 | 2 | 2 |
| Segreto da | Sealed Secrets | OpenBao `counter/dev` | OpenBao `counter/prod` |

Ogni ambiente ha il suo contatore. Gli altri namespace (`envoy-gateway-system`, `openbao`, `external-secrets`, `cert-manager`, `kube-system`, `local-path-storage`, `argocd`) sono la **piattaforma**: servizi condivisi.

---

## 8. Dove sta ogni file

```text
backend/            codice NestJS + Dockerfile
frontend/           codice Angular + Dockerfile + nginx.conf
k8s/                YAML semplici: l'ambiente "default"
helm/counter/       il chart: i modelli dell'applicazione
helm/env/           cosa cambia tra dev e prod
platform/           i servizi condivisi (si applicano una volta)
lessons/            una lezione per argomento, più recap.md (comandi)
```

| File in `platform/` | A cosa serve |
|---|---|
| `gateway.yaml` | GatewayClass e Gateway |
| `argocd-values.yaml` | installazione di Argo CD |
| `argocd-app-*.yaml` | le due Application |
| `openbao-values.yaml` | disco di OpenBao, injector spento |
| `openbao-policy-*.hcl` | cosa ESO può leggere |
| `openbao-clustersecretstore.yaml` | come ESO raggiunge OpenBao |
| `cert-manager-values.yaml` | CRD e resolver per il controllo DNS |
| `cloudflare-externalsecret.yaml` | porta il token Cloudflare nel cluster |
| `clusterissuer-*.yaml` | Let's Encrypt di prova e vero |
| `certificate-*.yaml` | i certificati richiesti |

**Fuori dal repository, da custodire** (cartella utente): `openbao-init.json`, `sealed-secrets-key-backup.yaml`.

**Fuori dal cluster, account tuoi:** Squarespace (rinnovo del dominio), Cloudflare (token che scade a dicembre 2027).

---

## 9. Se qualcosa non va

Segui il viaggio dall'esterno verso l'interno e fermati al primo passo che fallisce.

| Domanda | Comando |
|---|---|
| Il cluster è acceso? | `kubectl get nodes` |
| Il nome porta a me? | `Resolve-DnsName dev.arvet.info` |
| HTTPS risponde, saltando il DNS? | `curl.exe -I --resolve dev.arvet.info:443:127.0.0.1 https://dev.arvet.info/` |
| Il Gateway è pronto? | `kubectl get gateway,httproute -A` |
| Il cluster coincide con Git? | `kubectl get application -n argocd` |
| I Pod girano? | `kubectl get pods -n dev` |
| Perché un Pod non parte? | `kubectl describe pod <nome> -n dev` |
| Cosa scrive l'app? | `kubectl logs deployment/counter-backend -n dev` |
| OpenBao è sbloccato? | `kubectl get pods -n openbao` (`0/1` = sigillato) |
| I segreti arrivano? | `kubectl get externalsecret -A` |
| Il certificato è valido? | `kubectl get certificate -n envoy-gateway-system` |

Dopo un riavvio del PC: avvia Docker Desktop, poi fai l'**unseal** di OpenBao (comandi in `lessons/recap.md`). Il resto riparte da solo.

---

## 10. Cosa è finto, cosa manca, cosa pulire

**Semplificazioni da laboratorio** (in un caso vero si farebbe diversamente):
- l'applicazione **non usa** `API_TOKEN`: esiste solo per imparare a gestire un segreto;
- OpenBao ha una sola chiave di sblocco, un solo Pod e traffico interno in HTTP;
- la stessa identità legge i segreti di `dev` e di `prod`;
- il contatore sta in un file: con più copie del backend servirebbe un database;
- il sito si raggiunge solo dal tuo PC; la porta HTTP 8090 non rimanda a HTTPS.

**Residui delle prove**, non servono più:
- `k8s/nginx-deployment.yaml` e `k8s/backend-sealedsecret-test.yaml`;
- `helm/podinfo-values.yaml`;
- il namespace `eso-test`, con un Secret che contiene il vecchio token di prova.

**Cosa manca** (prossime lezioni):
1. **Pipeline (GitHub Actions):** costruisce le immagini, le pubblica in un archivio e aggiorna la versione in Git.
