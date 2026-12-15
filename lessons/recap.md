# Recap: cosa ho costruito

Un contatore. La pagina (Angular) chiede al backend (NestJS) di aumentare un numero, e il backend lo salva in un file su un volume.

La stessa app gira tre volte nello stesso cluster:

| | namespace `default` | namespace `dev` | namespace `prod` |
|---|---|---|---|
| Installata con | `kubectl apply` (file in `k8s/`) | `helm` + `helm/env/dev.yaml` | `helm` + `helm/env/prod.yaml` |
| Indirizzo | http://localhost:8080 | http://localhost:8082 | http://localhost:8083 |
| Pod | 2 frontend, 1 backend | 1 frontend, 1 backend | 2 frontend, 1 backend |

## La mappa (uguale nei due namespace)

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
|     |        +-- Secret counter-secret  (da SealedSecret)     |
|     v                                                         |
|  PVC counter-data -> volume con counter.txt                   |
+---------------------------------------------------------------+
```

## I pezzi

| Pezzo | A cosa serve |
|---|---|
| **Pod** | il container in esecuzione; si può perdere e viene ricreato |
| **Deployment** | mantiene i Pod richiesti e gestisce rollout e rollback |
| **Service** | indirizzo stabile davanti ai Pod |
| **PVC** | spazio su disco che resta anche se il Pod muore |
| **Readiness / liveness** | può ricevere traffico? / va riavviato? |
| **ConfigMap / Secret** | configurazione fuori dall'immagine |
| **SealedSecret** | Secret cifrato, che si può salvare in Git |
| **Namespace** | separa ambienti nello stesso cluster |
| **Chart / values / release** | modelli / valori che li riempiono / un'installazione |

## Accendere l'ambiente

1. Aprire Docker Desktop e aspettare che Kubernetes sia verde.
2. `kubectl get pods -A` : i Pod di `default` e `dev` sono `Running` e `1/1`.
3. Aprire i due indirizzi.

Non serve rifare `apply` o `helm install`: il cluster ricorda.

## Vedere cosa succede

```powershell
kubectl get pods -n <namespace> -w                       # stato in tempo reale
kubectl describe pod <nome> -n <namespace>               # perché non parte (Events)
kubectl logs deployment/counter-backend -n <namespace>   # cosa scrive l'app
kubectl get svc,pvc -n <namespace>
helm list -A
helm get values counter -n dev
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
# dev: cambiare il tag in helm/env/dev.yaml, poi
helm upgrade counter helm/counter -n dev -f helm/env/dev.yaml --wait
```

Dopo aver cambiato solo una ConfigMap o un Secret: `kubectl rollout restart deployment/<nome> -n <namespace>`.

## Nuovo ambiente: cifrare il suo token

Ogni namespace ha il suo token cifrato: un `SealedSecret` vale solo per **un nome e un namespace**. Sostituisci `<ambiente>` (per esempio `prod`) e il valore:

```powershell
kubectl create secret generic counter-secret -n <ambiente> --from-literal=API_TOKEN=<valore> --dry-run=client -o yaml | kubeseal -n <ambiente> --format yaml -w "$env:TEMP\<ambiente>-sealed.yaml"
code "$env:TEMP\<ambiente>-sealed.yaml"
```

1. Il primo comando prepara il Secret in chiaro, senza crearlo, e `kubeseal` lo cifra.
2. Nel file aperto copia **solo la stringa lunga** accanto a `API_TOKEN:`.
3. Incollala in `helm/env/<ambiente>.yaml`, alla voce `backend.encryptedApiToken`.
4. Controlla con `helm template counter helm/counter -n <ambiente> -f helm/env/<ambiente>.yaml`: nell'output il namespace deve essere quello giusto.
5. Elimina il file temporaneo.

Più segreti insieme: `--from-env-file=<file>.env` al posto di `--from-literal`. Il file `.env` è in chiaro e non va mai in Git.

Quando i segreti saranno molti, la soluzione è un archivio centrale (OpenBao con External Secrets Operator): è in programma a fine percorso.

## Ripartire da zero (solo se il cluster è stato resettato)

Dalla cartella del progetto, con il cluster già creato (vedi lezione 0). L'ordine conta. I numeri dei contatori vanno persi.

```powershell
# 1. immagini
docker build -t counter-backend:1.0 ./backend
docker build -t counter-frontend:1.2 ./frontend

# 2. Sealed Secrets e la chiave salvata
kubectl apply -f https://github.com/bitnami/sealed-secrets/releases/download/v0.41.2/controller.yaml
kubectl rollout status deployment/sealed-secrets-controller -n kube-system
kubectl apply -f "$HOME\sealed-secrets-key-backup.yaml"
kubectl delete pod -n kube-system -l name=sealed-secrets-controller
kubectl rollout status deployment/sealed-secrets-controller -n kube-system

# 3. namespace default
kubectl apply -f k8s/backend-configmap.yaml -f k8s/backend-sealedsecret.yaml -f k8s/backend-pvc.yaml
kubectl apply -f k8s/backend-deployment.yaml -f k8s/backend-service.yaml
kubectl apply -f k8s/frontend-deployment.yaml -f k8s/frontend-service.yaml

# 4. namespace dev
helm install counter helm/counter -n dev --create-namespace -f helm/env/dev.yaml --wait
```

`k8s/nginx-deployment.yaml` è una prova delle prime lezioni, e `k8s/backend-sealedsecret-test.yaml` serve solo al namespace `test`: per questo non usare `kubectl apply -f k8s/`.

## Cose da ricordare

- La copia della chiave (`sealed-secrets-key-backup.yaml`, nella cartella utente) non va mai in Git.
- `helm.sh/resource-policy: keep` protegge il PVC da `helm uninstall`, **non** dalla cancellazione del namespace o dal reset del cluster.
- Con Helm, `-n <ambiente>` e `-f helm/env/<ambiente>.yaml` vanno sempre in coppia: se li sbagli Helm non se ne accorge.
- `kubectl apply` e `helm` rispondono appena il cluster accetta la richiesta: usa `--wait` o guarda i Pod.
- Se cambi la porta di un Service `LoadBalancer` e il PC non risponde, ricrea il Service.

## Prossimi passi

1. Un secondo ambiente con il chart (per esempio `prod`).
2. Ingress o Gateway API.
3. OpenBao con External Secrets Operator.

## Mettiti alla prova

1. Che differenza c'è tra `kubectl apply -f` e `helm upgrade -f`?
2. Perché lo stesso `SealedSecret` non funziona in due namespace?
3. Un Pod è `Pending` e un altro `0/1 Running`: da dove cominci in ciascun caso?
4. Perché la liveness del backend non controlla più `/counter`?
5. Cosa succede ai valori passati con `--set` al successivo `upgrade`?
6. Per aggiungere l'ambiente `prod`, quali file devi creare e quali restano uguali?
