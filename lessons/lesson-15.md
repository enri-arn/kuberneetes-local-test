# Lezione 15: ConfigMap e Secret

## Obiettivo

Cambiare la configurazione dell'applicazione senza ricostruire l'immagine.

## Concetti

| Termine | Significato |
|---|---|
| **ConfigMap** | Coppie chiave e valore di configurazione non riservata. |
| **Secret** | Come una ConfigMap, per dati riservati (password, token). |
| **Variabile d'ambiente** | Il modo più semplice per passare un valore al container. |

La stessa immagine può girare in ambienti diversi: cambia solo la configurazione.

Il backend legge due variabili, `PORT` e `COUNTER_FILE`, con un valore predefinito scritto nel `Dockerfile`. Il valore dato dal Deployment ha la precedenza.

## Forma nei manifest

La ConfigMap è un file a sé:

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: <nome della ConfigMap>
data:
  <NOME_VARIABILE>: "<valore>"
```

Il Deployment la usa dentro il container, allo stesso livello di `image`:

```yaml
envFrom:
  - configMapRef:
      name: <nome della ConfigMap>
```

## Passi

1. Creare `k8s/backend-configmap.yaml` che imposta `COUNTER_FILE` su un file diverso, sempre dentro `/app/data`.
2. Collegarla al backend, applicare e osservare il contatore.
3. Cambiare il valore nella ConfigMap e osservare cosa succede ai Pod.
4. Creare un Secret.

## Osservato

- Un percorso senza `/` iniziale parte dalla cartella di lavoro (`/app`): fuori dal volume, dove il backend non può scrivere. L'errore `EACCES` si legge nei log, mentre il Pod resta `1/1`.
- Modificare la ConfigMap non cambia i Pod già in esecuzione: le variabili d'ambiente si leggono all'avvio. Serve `kubectl rollout restart deployment/counter-backend`.
- Tornando al file di prima si ritrova il numero: cambiare percorso non cancella i dati sul volume.

## Comandi

```powershell
kubectl get configmaps
kubectl describe configmap <nome>
kubectl exec deployment/counter-backend -- printenv COUNTER_FILE   # cosa vede il container
```
