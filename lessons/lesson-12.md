# Lezione 12: raggiungere l'app senza port-forward

## Obiettivo

Aprire l'applicazione dal browser senza tenere aperto un tunnel.

## Tipi di Service

| Tipo | Raggiungibile da |
|---|---|
| `ClusterIP` | solo dall'interno del cluster |
| `NodePort` | una porta alta (di norma 30000-32767) aperta su ogni nodo |
| `LoadBalancer` | un indirizzo esterno, fornito dall'ambiente in cui gira il cluster |

In Docker Desktop un Service `LoadBalancer` dovrebbe essere raggiungibile su `localhost`, alla porta indicata in `port`. Con kind i nodi sono container, quindi un `NodePort` non è automaticamente raggiungibile dal PC.

Va esposto **solo il frontend**: il backend resta `ClusterIP`, perché lo chiama nginx dall'interno del cluster.

## Comandi

```powershell
kubectl apply -f k8s/frontend-service.yaml
kubectl get service counter-frontend      # colonne TYPE, EXTERNAL-IP, PORT(S)
kubectl describe service counter-frontend
```

## Nota

Nelle applicazioni reali con più servizi HTTP si usa di solito un unico punto di ingresso, che smista le richieste in base a nome e percorso: **Ingress** o la più recente **Gateway API**.
