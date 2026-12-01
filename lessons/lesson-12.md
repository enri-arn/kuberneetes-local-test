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

## Cosa abbiamo osservato

- L'applicazione risponde su `http://localhost:8080` senza port-forward.
- `EXTERNAL-IP` vale `172.19.0.7`: è un indirizzo della rete Docker `kind`, assegnato a un container `kindccm-...` che fa da load balancer. Dal PC si usa `localhost`, dove Docker Desktop pubblica il servizio.
- Prima di una prova conviene chiudere i vecchi port-forward sulla stessa porta, altrimenti non è chiaro quale strada stia usando il browser.

## Perché il tunnel resta in piedi se si cancella il backend

Il port-forward è collegato a un Pod del **frontend**, che non viene toccato. nginx chiama il backend attraverso il Service, il cui indirizzo non cambia. Il Deployment crea un nuovo Pod backend e, quando è pronto, le richieste tornano a funzionare.

## Nota

Nelle applicazioni reali con più servizi HTTP si usa di solito un unico punto di ingresso, che smista le richieste in base a nome e percorso: **Ingress** o la più recente **Gateway API**.
