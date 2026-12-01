# Lezione 13: aggiornare l'applicazione

## Obiettivo

Pubblicare una nuova versione del frontend senza interromperlo, e tornare alla precedente.

## Concetti

| Termine | Significato |
|---|---|
| **Rollout** | Il passaggio di un Deployment a una nuova versione. |
| **RollingUpdate** | I Pod nuovi sostituiscono i vecchi gradualmente. |
| **Revisione** | Una versione precedente del template, conservata in un ReplicaSet. |
| **Rollback** | Il ritorno a una revisione precedente. |

Il rollout parte quando cambia il **template** dei Pod, per esempio l'immagine. Cambiare solo `replicas` non crea una revisione.

## Passi

1. Modificare qualcosa di visibile nel frontend.
2. Costruire l'immagine con un **nuovo tag**, `counter-frontend:1.1`.
3. Aggiornare `image` nel Deployment ed eseguire `apply`.

## Comandi

```powershell
kubectl get pods -w                                      # osserva in tempo reale (Ctrl+C per uscire)
kubectl rollout status deployment/counter-frontend
kubectl rollout history deployment/counter-frontend
kubectl rollout undo deployment/counter-frontend         # torna alla revisione precedente
kubectl get replicasets
```

## File e cluster

`rollout undo` modifica il cluster, **non il file YAML**. Dopo un rollback il file indica ancora la versione nuova, e un successivo `apply` la ripristinerebbe. Allinea il file a ciò che deve girare.
