# Lezione 11: il frontend nel cluster

## Obiettivo

Eseguire `counter-frontend:1.0` in Kubernetes e usare l'applicazione completa dentro il cluster.

## Il percorso di una richiesta

```
Browser
  → port-forward
  → Service counter-frontend:80
  → Pod nginx
      ├─ /       file di Angular
      └─ /api/   → Service counter-backend:3000 → Pod NestJS → volume
```

## Frontend e backend a confronto

| | Frontend | Backend |
|---|---|---|
| Conserva dati | No (**stateless**) | Sì (**stateful**, nel nostro caso) |
| Repliche | Può averne diverse | Una sola, per via del file condiviso |
| Volume | Nessuno | PVC `counter-data` |
| Strategia | `RollingUpdate` (default) | `Recreate` |

## I file

- `k8s/frontend-deployment.yaml`: due repliche, immagine `counter-frontend:1.0`, porta del container `80`.
- `k8s/frontend-service.yaml`: nome `counter-frontend`, tipo `ClusterIP`, porta `80`.

Le label del frontend devono essere diverse da quelle del backend: se coincidono, un Service può inviare traffico ai Pod sbagliati.

`--add-host` non serve più: il nome `counter-backend` è risolto dal DNS del cluster.

## Comandi

```powershell
kubectl apply -f k8s/frontend-deployment.yaml -f k8s/frontend-service.yaml
kubectl get pods,services -o wide
kubectl get endpointslices
kubectl port-forward service/counter-frontend 8080:80
kubectl logs -l app=<label> --prefix
```

## Problema incontrato: file copiati e non rinominati

I file del frontend, copiati da quelli del backend, avevano ancora lo stesso nome di Deployment e le stesse label, con la porta `8080`.

**Nomi.** Kubernetes riconosce un oggetto da tipo, nome e namespace, non dal nome del file. Applicare un secondo Deployment con lo stesso nome non ne crea uno nuovo: **aggiorna quello esistente**. Il backend è stato sostituito dal frontend. `kubectl apply` risponde `configured` (modificato) invece di `created` (creato).

**Label.** Entrambi i Service selezionavano `app: counter`, quindi puntavano allo stesso Pod.

**Porte.** nginx ascolta sulla `80` (`listen 80;`). Il Service inoltrava alla `8080`, dove nessuno rispondeva: `connection refused`. `containerPort` non cambia la porta su cui il programma ascolta.

Le porte di un comando `port-forward` sono `porta-del-PC:porta-del-Service`.

Indizi per accorgersene:

```powershell
kubectl get deployments -o wide    # quale immagine usa ogni Deployment
kubectl get endpointslices         # verso quali Pod e porte inoltra ogni Service
```

## Problema incontrato: `field is immutable`

```
spec.selector: Invalid value: ...: field is immutable
```

Il `selector` di un Deployment si decide alla creazione e non si può più modificare: è il criterio con cui il Deployment riconosce i propri Pod. Per cambiarlo bisogna **eliminare il Deployment e ricrearlo**:

```powershell
kubectl delete deployment <nome>
kubectl apply -f <file>
```

L'applicazione si interrompe per il tempo necessario. La PVC è un oggetto separato e resta, con i suoi dati. Non eliminare la PVC: con la StorageClass `standard` (`Delete`) si perderebbero anche i dati.

Il `selector` di un **Service**, invece, si può modificare con `apply`. Quando cambi le label dei Pod, aggiorna anche i Service che li selezionano.

## Nota sul port-forward

Il port-forward verso un Service sceglie un solo Pod: attraverso il tunnel non si vede la distribuzione del traffico tra le repliche, che avviene per le richieste fatte dentro il cluster.
