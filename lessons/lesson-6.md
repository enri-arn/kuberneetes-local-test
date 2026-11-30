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

## Prova

1. Incrementa il contatore.
2. Cancella il Pod.
3. Leggi il valore dal nuovo Pod e controlla su quale nodo si trova.
