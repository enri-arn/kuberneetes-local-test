# Recap: cosa ho costruito

Un contatore. La pagina (Angular) chiede al backend (NestJS) di aumentare un numero, e il backend lo salva in un file su un volume.

La stessa app gira tre volte nello stesso cluster:

| | namespace `default` | namespace `dev` | namespace `prod` |
|---|---|---|---|
| Gestita da | `kubectl apply` (file in `k8s/`) | Argo CD, sync automatico (`helm/env/dev.yaml`) | Argo CD, sync manuale (`helm/env/prod.yaml`) |
| Token da | SealedSecret | OpenBao (`counter/dev`) | OpenBao (`counter/prod`) |
| Indirizzo diretto | http://localhost:8080 | http://localhost:8082 | http://localhost:8083 |
| Indirizzo dal Gateway | non c'è | https://dev.arvet.info | https://prod.arvet.info |
| Pod | 2 frontend, 1 backend | 2 frontend, 1 backend | 2 frontend, 1 backend |

## La mappa (uguale nei tre namespace)

```text
   BROWSER
      |
+-----|------------------------- NAMESPACE ----------------------+
|     v                                                         |
|  Service counter-frontend   (LoadBalancer)                    |
|     |                                                         |
|     v                                                         |
|  Pod frontend: nginx + Angular        <- Deployment           |
|     |  richieste /api/...                                     |
|     v                                                         |
|  Service counter-backend    (ClusterIP, 3000)                 |
|     |                                                         |
|     v                                                         |
|  Pod backend: NestJS                  <- Deployment           |
|     |        ^                                                |
|     |        +-- ConfigMap counter-config (percorso del file) |
|     |        +-- Secret counter-secret  (OpenBao/ESO o SealedSecret) |
|     v                                                         |
|  PVC counter-data -> volume con counter.txt                   |
+---------------------------------------------------------------+
```

## L'ingresso condiviso (dev e prod)

```text
browser --> Gateway "ingresso" (443 HTTPS e 8090 HTTP, namespace envoy-gateway-system)
              |-- dev.arvet.info  --> HTTPRoute (ns dev)  --> Service counter-frontend
              |-- prod.arvet.info --> HTTPRoute (ns prod) --> Service counter-frontend
```

Si sceglie l'ambiente dal **nome**. Un nome senza regola dà 404. L'HTTPRoute è nel chart (`frontend-httproute.yaml`, nome da `gateway.host`); GatewayClass e Gateway sono in `platform/gateway.yaml` e si applicano una volta sola. `default` non ha una route.

## I pezzi

| Pezzo | A cosa serve |
|---|---|
| **Pod** | il container in esecuzione; si può perdere e viene ricreato |
| **Deployment** | mantiene i Pod richiesti e gestisce rollout e rollback |
| **Service** | indirizzo stabile davanti ai Pod |
| **PVC** | spazio su disco che resta anche se il Pod muore |
| **Readiness / liveness** | può ricevere traffico? / va riavviato? |
| **ConfigMap / Secret** | configurazione fuori dall'immagine |
| **SealedSecret** | Secret cifrato, che si può salvare in Git (ora solo `default`); si decifra solo con la chiave privata del controller |
| **OpenBao** | archivio dei segreti (come Key Vault), in `secret/counter/<ambiente>` |
| **ClusterSecretStore / ExternalSecret** | connessione a OpenBao / "copia questa chiave in questo Secret" (ESO) |
| **Namespace** | separa ambienti nello stesso cluster |
| **Chart / values / release** | modelli / valori che li riempiono / un'installazione |
| **Gateway / HTTPRoute** | ingresso unico / regola "questo nome va a questo Service" |

## Accendere l'ambiente

1. Aprire Docker Desktop e aspettare che Kubernetes sia verde.
2. `kubectl get pods -A` : i Pod di `default`, `dev` e `prod` sono `Running` e `1/1`.
3. Aprire gli indirizzi (anche `https://dev.arvet.info` e `https://prod.arvet.info`).
4. **Sbloccare OpenBao**: dopo ogni riavvio è sigillato (Pod `0/1`), i segreti restano sul disco ma non risponde.

```powershell
$init = Get-Content "$HOME\openbao-init.json" -Raw | ConvertFrom-Json
kubectl exec -n openbao openbao-0 -- bao operator unseal $init.unseal_keys_b64[0]
kubectl exec -n openbao openbao-0 -- bao login -no-print $init.root_token
```

Se `login` risponde `permission denied`, quel file non appartiene a **questo** OpenBao (vedi "Cose da ricordare").

Non serve rifare `apply` o `helm install`: il cluster ricorda.

Interfaccia di Argo CD (il comando resta aperto):

```powershell
kubectl port-forward service/argocd-server -n argocd 8085:443    # https://localhost:8085, utente admin
```

## Vedere cosa succede

```powershell
kubectl get pods -n <namespace> -w                       # stato in tempo reale
kubectl describe pod <nome> -n <namespace>               # perché non parte (Events)
kubectl logs deployment/counter-backend -n <namespace>   # cosa scrive l'app
kubectl get svc,pvc -n <namespace>
kubectl get application -n argocd                        # Synced? Healthy?
helm list -A                                             # solo la piattaforma conta: le release counter sono residui
```

| Stato del Pod | Di solito significa |
|---|---|
| `Pending` | non assegnabile: risorse o volume |
| `CreateContainerConfigError` | manca ConfigMap o Secret |
| `ImagePullBackOff` | immagine o tag non trovati |
| `0/1 Running` | la readiness fallisce |
| `CrashLoopBackOff` | il container si riavvia di continuo |

## Modificare l'app

```powershell
docker build -t counter-frontend:<nuovo tag> ./frontend
# default: cambiare il tag in k8s/frontend-deployment.yaml, poi
kubectl apply -f k8s/frontend-deployment.yaml
# dev: cambiare il tag in helm/env/dev.yaml, poi commit e push: Argo CD applica da solo
# prod: stessa cosa in helm/env/prod.yaml, poi in Argo CD controllare il Diff e premere Sync
```

Su `dev` e `prod` **non** si usano più `helm upgrade`, `kubectl edit` o `kubectl scale`: la verità è in Git.

Dopo aver cambiato solo una ConfigMap o un Secret: `kubectl rollout restart deployment/<nome> -n <namespace>`.

## Segreti di un ambiente (OpenBao)

Il token di `dev` e `prod` sta in OpenBao, non in Git. Nel chart c'è solo il percorso, in `helm/env/<ambiente>.yaml`: `backend.secretPath: counter/<ambiente>`.

```powershell
# inserire o cambiare un valore (ogni put crea una nuova versione)
kubectl exec -n openbao openbao-0 -- bao kv put secret/counter/<ambiente> API_TOKEN=<valore>
kubectl exec -n openbao openbao-0 -- bao kv get secret/counter/<ambiente>
# entro 1 minuto ESO aggiorna il Secret; il Pod lo vede solo dopo
kubectl rollout restart deployment/counter-backend -n <ambiente>
```

Per un ambiente nuovo: `bao kv put` del suo percorso, `secretPath` nel suo file `helm/env/<ambiente>.yaml`, poi `helm install ... -n <ambiente> -f helm/env/<ambiente>.yaml`.

## Namespace `default`: SealedSecret

`default` non usa Helm e ha ancora il suo `SealedSecret` in `k8s/`. Per cifrare di nuovo un token (un SealedSecret vale per **un solo nome e namespace**):

```powershell
kubectl create secret generic counter-secret -n default --from-literal=API_TOKEN=<valore> --dry-run=client -o yaml | kubeseal -n default --format yaml -w "$env:TEMP\default-sealed.yaml"
```

Copia il risultato in `k8s/backend-sealedsecret.yaml` e poi elimina il file temporaneo. Un file `.env` in chiaro non va mai in Git.

## HTTPS con certificato vero

```text
Cloudflare token -> OpenBao -> ESO -> Secret in cert-manager
cert-manager -> Let's Encrypt (DNS-01) -> Secret arvet-info-prod-tls -> Gateway :443
```

| Pezzo | Dove |
|---|---|
| dominio | `arvet.info`: registrato su Squarespace, DNS su Cloudflare |
| record `A` `dev`, `prod` | `127.0.0.1`, DNS only |
| cert-manager | `platform/cert-manager-values.yaml` |
| token nel cluster | `platform/cloudflare-externalsecret.yaml` (+ policy `certmanager-read`) |
| chi emette / cosa | `platform/clusterissuer-*.yaml`, `platform/certificate-*.yaml` |
| listener HTTPS | `platform/gateway.yaml` |

```powershell
kubectl get certificate -n envoy-gateway-system            # READY True
kubectl describe challenge -n envoy-gateway-system         # se resta False
curl.exe -I --resolve dev.arvet.info:443:127.0.0.1 https://dev.arvet.info/
```

- Il certificato si rinnova da solo, ma serve che il cluster sia acceso, OpenBao sbloccato e il token Cloudflare valido (**scade a dicembre 2027**).
- La produzione di Let's Encrypt ha limiti: per le prove usare `letsencrypt-staging`.

## Ripartire da zero su un PC nuovo

Si parte da un Windows 11 senza niente (nemmeno Docker). L'ordine conta. I numeri dei contatori vanno persi.

### A. Cosa serve avere in mano

| Cosa | Dove | Se manca |
|---|---|---|
| token API Cloudflare | dashboard Cloudflare → My Profile → API Tokens | se ne crea uno nuovo: permessi *Zone → DNS → Edit* e *Zone → Zone → Read*, solo sulla zona `arvet.info` |
| `sealed-secrets-key-backup.yaml` | cartella utente (fuori da Git) | senza, il `SealedSecret` in `k8s/` non si decifra: rigenerarlo con `kubeseal` (sezione `default`) oppure saltare `default` |
| `openbao-init.json` | **non** si porta da un altro PC: si crea al punto D | — |

### B. Strumenti (PowerShell)

```powershell
winget install --id Git.Git -e
winget install --id Docker.DockerDesktop -e
winget install --id Helm.Helm -e
# kubeseal serve solo per rigenerare il SealedSecret di default (binario da github.com/bitnami-labs/sealed-secrets/releases)
wsl --update          # Docker Desktop usa WSL2; riavviare il PC se richiesto
```

Riavviare il PC se Docker lo chiede, poi aprire un **nuovo** terminale (il `PATH` si aggiorna solo lì). Avviare Docker Desktop, attivare *Settings → General → Use containerd for pulling and storing images*, e creare il cluster come nella lezione 0 (tipo **kind**, 3 nodi). `kubectl` arriva con Docker Desktop.

```powershell
git clone <url del repository> kuberneetes-local-test
cd kuberneetes-local-test
docker info --format '{{.CgroupVersion}}'     # 2
kubectl get nodes                             # 3 nodi Ready
```

### C. Immagini e namespace `default`

```powershell
docker build -t counter-backend:1.0 ./backend
docker build -t counter-frontend:1.2 ./frontend
# se più avanti un Pod va in ImagePullBackOff su queste immagini, vanno importate nei nodi del cluster

# Sealed Secrets (se la chiave non c'è, saltare la riga con il backup e rigenerare k8s/backend-sealedsecret.yaml dopo il riavvio del controller)
kubectl apply -f https://github.com/bitnami/sealed-secrets/releases/download/v0.41.2/controller.yaml
kubectl rollout status deployment/sealed-secrets-controller -n kube-system
kubectl apply -f "$HOME\sealed-secrets-key-backup.yaml"
kubectl delete pod -n kube-system -l name=sealed-secrets-controller
kubectl rollout status deployment/sealed-secrets-controller -n kube-system

kubectl apply -f k8s/backend-configmap.yaml -f k8s/backend-sealedsecret.yaml -f k8s/backend-pvc.yaml
kubectl apply -f k8s/backend-deployment.yaml -f k8s/backend-service.yaml
kubectl apply -f k8s/frontend-deployment.yaml -f k8s/frontend-service.yaml
```

### D. Gateway, OpenBao, External Secrets

```powershell
# Gateway (prima di dev e prod, perché le HTTPRoute ne hanno bisogno)
helm install eg oci://docker.io/envoyproxy/gateway-helm --version v1.10.1 -n envoy-gateway-system --create-namespace --wait
kubectl apply -f platform/gateway.yaml

helm repo add openbao https://openbao.github.io/openbao-helm
helm repo add external-secrets https://charts.external-secrets.io
helm repo add jetstack https://charts.jetstack.io
helm repo update
helm install openbao openbao/openbao --version 0.30.8 -n openbao --create-namespace -f platform/openbao-values.yaml
helm install external-secrets external-secrets/external-secrets --version 2.15.0 -n external-secrets --create-namespace --wait

# init: UNA volta per cluster. Se esiste già un openbao-init.json di un altro PC, rinominarlo prima (non funziona qui)
kubectl exec -n openbao openbao-0 -- bao operator init -key-shares=1 -key-threshold=1 -format=json > "$HOME\openbao-init.json"
$init = Get-Content "$HOME\openbao-init.json" -Raw | ConvertFrom-Json
kubectl exec -n openbao openbao-0 -- bao operator unseal $init.unseal_keys_b64[0]
kubectl exec -n openbao openbao-0 -- bao login -no-print $init.root_token

kubectl exec -n openbao openbao-0 -- bao secrets enable -path=secret kv-v2
kubectl exec -n openbao openbao-0 -- bao kv put secret/counter/dev API_TOKEN=<valore dev>
kubectl exec -n openbao openbao-0 -- bao kv put secret/counter/prod API_TOKEN=<valore prod>
# accesso di ESO: policy in sola lettura e Kubernetes auth
Get-Content .\platform\openbao-policy-counter-read.hcl | kubectl exec -i -n openbao openbao-0 -- bao policy write counter-read -
Get-Content .\platform\openbao-policy-certmanager-read.hcl | kubectl exec -i -n openbao openbao-0 -- bao policy write certmanager-read -
kubectl exec -n openbao openbao-0 -- bao auth enable kubernetes
kubectl exec -n openbao openbao-0 -- bao write auth/kubernetes/config kubernetes_host=https://kubernetes.default.svc:443
kubectl exec -n openbao openbao-0 -- bao write auth/kubernetes/role/eso bound_service_account_names=external-secrets bound_service_account_namespaces=external-secrets policies="counter-read,certmanager-read" ttl=1h
kubectl apply -f platform/openbao-clustersecretstore.yaml
```

### E. HTTPS (cert-manager + Cloudflare)

```powershell
kubectl exec -n openbao openbao-0 -- bao kv put secret/cert-manager/cloudflare api-token=<token Cloudflare>
helm install cert-manager jetstack/cert-manager --version v1.22.0 -n cert-manager --create-namespace -f platform/cert-manager-values.yaml --wait
kubectl apply -f platform/cloudflare-externalsecret.yaml
kubectl apply -f platform/clusterissuer-prod.yaml
kubectl apply -f platform/certificate-prod.yaml
kubectl get certificate -n envoy-gateway-system -w        # READY True dopo 1-3 minuti
```

I record `A` `dev` e `prod` su Cloudflare (`127.0.0.1`, DNS only) sono già a posto: sono sul DNS, non sul PC.

### F. dev e prod (con Argo CD)

```powershell
helm repo add argo https://argoproj.github.io/argo-helm
helm repo update
helm install argocd argo/argo-cd --version 10.20.13 -n argocd --create-namespace -f platform/argocd-values.yaml --wait
kubectl create namespace dev
kubectl create namespace prod
kubectl apply -f platform/argocd-app-dev.yaml -f platform/argocd-app-prod.yaml
```

`dev` si allinea da solo; per `prod` aprire Argo CD e premere **Sync**. La password iniziale di `admin` è nel Secret `argocd-initial-admin-secret` (namespace `argocd`): cambiarla e cancellare il Secret.

Verifica: `kubectl get pods -A`, poi `https://dev.arvet.info` e `https://prod.arvet.info`.

`--version` vuole la CHART VERSION (colonna di `helm search repo`), non la APP VERSION.

`k8s/nginx-deployment.yaml` è una prova delle prime lezioni, e `k8s/backend-sealedsecret-test.yaml` serve solo al namespace `test`: per questo non usare `kubectl apply -f k8s/`.

## Cose da ricordare

- La copia della chiave (`sealed-secrets-key-backup.yaml`, nella cartella utente) non va mai in Git.
- `helm.sh/resource-policy: keep` protegge il PVC da `helm uninstall`, **non** dalla cancellazione del namespace o dal reset del cluster.
- Con Helm, `-n <ambiente>` e `-f helm/env/<ambiente>.yaml` vanno sempre in coppia: se li sbagli Helm non se ne accorge (successo davvero: `dev` con i values di `prod`, e il token non si decifrava). Se sospetti: `helm list -A` e `helm get values counter -n <ambiente>`.
- `kubectl apply` e `helm` rispondono appena il cluster accetta la richiesta: usa `--wait` o guarda i Pod.
- OpenBao dopo ogni riavvio è sigillato: va sbloccato a mano. La chiave e il token `root` stanno in `openbao-init.json` nella cartella utente: se perdi quel file, i dati sul disco non si recuperano. Non aprirlo in sessioni condivise, non metterlo in Git.
- `openbao-init.json` appartiene a **un solo** OpenBao (cioè a un disco): su un altro PC o dopo un reset del cluster non vale più e il login dà `permission denied`. Per ogni PC tenere un file separato (es. `openbao-init.casa.json`) e usare quello giusto.
- Non confondere `sealed-secrets-key-backup.yaml` (chiave del controller Sealed Secrets) con `openbao-init.json` (chiave OpenBao e token `root`).
- ESO aggiorna il Secret, ma il Pod vede il nuovo valore solo dopo `kubectl rollout restart`.
- ESO entra in OpenBao con il suo account di servizio (Kubernetes auth) e può solo leggere `counter/*`: nessun token da conservare. Se qualcosa non sincronizza: log di ESO, poi annotazione `force-sync`.
- Se cambi la porta di un Service `LoadBalancer` e il PC non risponde, ricrea il Service. Vale anche dopo aver aggiunto il listener 443 al Gateway: `kubectl delete svc -n envoy-gateway-system envoy-envoy-gateway-system-ingresso-<hash>` e Envoy Gateway lo ricrea.
- Su una rete aziendale che ispeziona il traffico HTTPS, i Pod di cert-manager vanno in `ImagePullBackOff` e Let's Encrypt dà `x509: certificate signed by unknown authority`: il blocco E del recap va fatto su una rete senza ispezione.

## Prossimi passi

1. Pipeline (GitHub Actions): costruisce le immagini e aggiorna il tag in Git.

## Mettiti alla prova

1. Che differenza c'è tra `kubectl apply -f` e `helm upgrade -f`?
2. Perché lo stesso `SealedSecret` non funziona in due namespace?
3. Un Pod è `Pending` e un altro `0/1 Running`: da dove cominci in ciascun caso?
4. Perché la liveness del backend non controlla più `/counter`?
5. Cosa succede ai valori passati con `--set` al successivo `upgrade`?
6. Per aggiungere l'ambiente `prod`, quali file devi creare e quali restano uguali?
7. Perché `altro.localhost:8090` risponde 404 mentre `dev.localhost:8090` funziona?
8. Hai lanciato `helm upgrade -n dev -f helm/env/prod.yaml`: quali tre cose vanno storte e come te ne accorgi?
9. Cambi un valore in OpenBao: cosa si aggiorna da solo e cosa devi fare tu?
10. Perché `kind: ClusterSecretStore` nell'ExternalSecret è obbligatorio?
