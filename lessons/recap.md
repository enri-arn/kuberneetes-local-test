# Recap: cosa sto costruendo

Un contatore. La pagina (Angular) chiede al backend (NestJS) di aumentare un numero, e il backend lo salva in un file che deve sopravvivere ai riavvii.

## La mappa

```text
   BROWSER  ->  http://localhost:8080
                     |
+--------------------|---------------- CLUSTER ------------------+
|                    v                                          |
|      Service counter-frontend   (LoadBalancer, 8080 -> 80)    |
|             |                |                                |
|             v                v                                |
|      [Pod frontend]    [Pod frontend]    <- Deployment, 2     |
|       nginx+Angular     nginx+Angular                         |
|             |                |                                |
|             +-------+--------+   richieste /api/...           |
|                     v                                         |
|      Service counter-backend    (ClusterIP, 3000)             |
|                     |                                         |
|                     v                                         |
|              [Pod backend]               <- Deployment, 1     |
|                 NestJS                                        |
|                     |  cartella /app/data                     |
|                     v                                         |
|       PVC counter-data -> volume con counter.txt              |
+---------------------------------------------------------------+
```

## Dal codice al Pod

```text
codice  --Dockerfile-->  immagine  --Deployment (YAML)-->  Pod
```

## I pezzi

| Pezzo | A cosa serve | File |
|---|---|---|
| **Cluster** | 3 nodi: 1 control-plane (decide), 2 worker (eseguono i Pod dell'app) | Docker Desktop |
| **Pod** | contiene il container in esecuzione; si può perdere e viene ricreato | nessuno, li crea il Deployment |
| **Deployment** | mantiene il numero di Pod richiesto | `k8s/*-deployment.yaml` |
| **Service** | indirizzo stabile davanti ai Pod | `k8s/*-service.yaml` |
| **PVC** | richiesta di spazio che resta anche se il Pod muore | `k8s/backend-pvc.yaml` |

## Accendere l'ambiente

1. Aprire Docker Desktop e aspettare che Kubernetes sia verde.
2. `kubectl get pods` : tutti `Running` e `1/1`.
3. Aprire `http://localhost:8080`.

Il cluster ricorda cosa gli è stato chiesto: non serve rifare `apply`.

## Vedere cosa succede

`kubectl apply` consegna solo la richiesta. Per guardare il risultato:

```powershell
kubectl get nodes                            # i nodi sono pronti?
kubectl get pods -o wide                     # i Pod girano? su quale nodo?
kubectl get deployments                      # quante repliche pronte?
kubectl get services                         # come si raggiungono?
kubectl get pvc                              # il volume è Bound?
kubectl describe pod <nome>                  # perché non parte? (vedi Events)
kubectl logs deployment/counter-backend      # cosa scrive l'applicazione?
```

## Ripartire da zero (solo se il cluster è stato resettato)

Dalla cartella del progetto, con il cluster già creato (vedi lezione 0):

```powershell
docker build -t counter-backend:1.0 ./backend
docker build -t counter-frontend:1.0 ./frontend
kubectl apply -f k8s/backend-pvc.yaml -f k8s/backend-deployment.yaml -f k8s/backend-service.yaml
kubectl apply -f k8s/frontend-deployment.yaml -f k8s/frontend-service.yaml
```

`k8s/nginx-deployment.yaml` è una prova delle prime lezioni e non fa parte dell'app: per questo non usare `kubectl apply -f k8s/`.

## Mettiti alla prova

1. Se cancello il Pod backend, cosa succede al Pod e cosa al numero del contatore?
2. Perché il frontend chiama `counter-backend` e non l'indirizzo IP del Pod?
3. Che differenza c'è tra `ClusterIP` e `LoadBalancer`?
4. Perché il frontend può avere 2 repliche senza problemi, mentre il backend ne ha 1?
5. Cosa devo fare perché una modifica al codice arrivi nel cluster?
