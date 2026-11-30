# Lezione 6: il volume persistente

## Obiettivo

Far sopravvivere `counter.txt` alla cancellazione del Pod.

## Concetti

| Termine | Significato |
|---|---|
| **PersistentVolume (PV)** | Un pezzo di spazio disco disponibile nel cluster. |
| **PersistentVolumeClaim (PVC)** | La richiesta di spazio fatta dall'applicazione. |
| **StorageClass** | Descrive come creare automaticamente un PV a partire da una PVC. |
| **volume** | Nel Pod, collega un nome a una PVC. |
| **volumeMount** | Nel container, indica in quale cartella montare quel volume. |

La catena è: `container → volumeMount → volume → PVC → PV → disco del nodo`.

## La StorageClass del cluster

```powershell
kubectl get storageclass
```

La classe predefinita è `standard`, con provisioner `rancher.io/local-path`:

- il disco è una cartella **su un singolo nodo**, quindi il Pod che la usa girerà sempre lì;
- `WaitForFirstConsumer`: il PV viene creato solo quando un Pod usa la PVC, che fino ad allora resta `Pending`;
- `Delete`: eliminando la PVC si eliminano anche il PV e i dati.

## Access mode

`ReadWriteOnce` significa che il volume può essere montato in lettura e scrittura da **un solo nodo** alla volta (non necessariamente da un solo Pod).

## Strategia di aggiornamento

Per default un Deployment avvia il nuovo Pod prima di fermare il vecchio (`RollingUpdate`). Con un file condiviso conviene `Recreate`, che prima ferma il vecchio e poi avvia il nuovo, al prezzo di una breve interruzione:

```yaml
spec:
  strategy:
    type: Recreate
```

## Comandi

```powershell
kubectl apply -f k8s/backend-pvc.yaml
kubectl get pvc
kubectl get pv
kubectl describe pvc <nome>
kubectl explain pod.spec.volumes
kubectl explain pod.spec.containers.volumeMounts
```

## Dove finisce davvero il file?

Un volume conserva **solo ciò che viene scritto dentro la cartella in cui è montato** (`mountPath`). Tutto il resto finisce nel filesystem del container, che si perde quando il Pod viene sostituito.

L'applicazione non sa che esiste un volume: scrive nel percorso indicato da `COUNTER_FILE`. Kubernetes non controlla che quel percorso e `mountPath` siano coerenti, quindi se non lo sono non compare nessun errore.

Per guardare dentro il container:

```powershell
kubectl exec deploy/counter-deployment -- printenv COUNTER_FILE
kubectl exec deploy/counter-deployment -- ls -l <cartella>
kubectl exec deploy/counter-deployment -- cat <percorso del file>
```

Il port-forward è solo un tunnel: fermarlo e riavviarlo non modifica i dati.

## Prova

1. Incrementa il contatore.
2. Cancella il Pod.
3. Leggi il valore dal nuovo Pod e controlla su quale nodo si trova.
