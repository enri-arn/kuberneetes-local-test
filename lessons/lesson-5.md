# Lezione 5: il backend nel cluster, senza volume

## Obiettivo

Eseguire l'immagine `counter-backend:1.0` in Kubernetes e verificare di persona che, senza volume, il dato si perde.

## Dove si trovano le immagini

Ogni nodo di kind è un container con un proprio archivio di immagini, separato da quello che vedi con `docker image ls`. Quando un nodo deve eseguire un Pod, scarica l'immagine. In Docker Desktop i nodi sono configurati per passare da un *mirror* locale (`registry-mirror`).

La proprietà `imagePullPolicy` stabilisce quando scaricare:

| Valore | Comportamento |
|---|---|
| `IfNotPresent` | scarica solo se il nodo non ha già l'immagine (default con un tag diverso da `latest`) |
| `Always` | controlla il registry a ogni avvio (default con `latest`) |
| `Never` | usa solo ciò che il nodo ha già |

Usa un tag di versione (`1.0`, `1.1`, ...) e cambialo quando ricostruisci l'immagine: un nodo che ha già quel tag potrebbe continuare a usare la versione vecchia.

## Il Deployment

File `k8s/backend-deployment.yaml`, con la stessa struttura della [Lezione 2](lesson-2.md):

- nome e label del backend;
- **una sola replica**;
- immagine `counter-backend:1.0`;
- porta del container `3000`.

## Comandi

```powershell
kubectl apply -f k8s/backend-deployment.yaml
kubectl get pods -o wide
kubectl describe pod <nome>                      # sezione Events
kubectl logs deployment/<nome-deployment>
kubectl port-forward deployment/<nome-deployment> 3000:3000
```

## Errori tipici

| Stato | Significato |
|---|---|
| `ErrImagePull` / `ImagePullBackOff` | il nodo non riesce a ottenere l'immagine |
| `CrashLoopBackOff` | il container parte e termina ripetutamente: guarda i log |
| `Pending` | il Pod non è ancora assegnato a un nodo: guarda gli eventi |

## Cosa abbiamo osservato

- Il nodo ha scaricato l'immagine locale senza passaggi aggiuntivi.
- Cancellando il Pod, il nuovo è partito con il contatore a `0`: il file stava nel filesystem del vecchio container.
- Il port-forward si è interrotto (`lost connection to pod`). Anche se indichi un Deployment, `kubectl` sceglie **un Pod** all'avvio e apre il tunnel verso quello; se il Pod sparisce, il tunnel non passa al sostituto. Per avere un indirizzo stabile davanti a Pod che cambiano esistono i **Service**.

## Tre livelli di persistenza

| Dove sta il file | Sopravvive alla cancellazione del container o Pod? |
|---|---|
| Filesystem del container | No |
| Volume Docker (`docker run -v`) | Sì, finché non elimini il volume |
| Volume Kubernetes persistente | Sì (prossima lezione) |
