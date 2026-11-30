# Lezione 1: il primo Pod

## Obiettivo

Eseguire un container nel cluster, osservarlo, raggiungerlo e cancellarlo. Usiamo l'immagine pronta di `nginx`, un web server.

## Concetti

- **Pod:** l'unità più piccola che Kubernetes esegue. Di norma contiene un solo container.
- **Scheduler:** il componente che decide su quale nodo mettere ogni Pod.
- **Taint:** un cartello "vietato" messo su un nodo. Lo scheduler non vi mette Pod, a meno che questi non lo tollerino.
- **Toleration:** la dichiarazione con cui un Pod accetta un taint.
- **Port-forward:** un tunnel temporaneo dal tuo PC a un Pod, utile per fare prove.

## Comandi

Creare il Pod:

```powershell
kubectl run web --image=nginx:alpine
kubectl get pods -o wide          # stato e nodo; ripeti finché è Running
```

Ispezionarlo:

```powershell
kubectl describe pod web          # dettagli ed eventi
kubectl logs web                  # output del container
```

La sezione **Events**, in fondo a `describe`, racconta assegnazione al nodo, download dell'immagine e avvio. È il primo posto da guardare quando qualcosa non funziona.

Raggiungerlo dal browser:

```powershell
kubectl port-forward pod/web 8080:80    # porta del PC : porta del Pod
```

Apri `http://localhost:8080`, poi ferma il comando con `Ctrl+C`.

Cancellarlo:

```powershell
kubectl delete pod web
kubectl get pods
```

## Cosa abbiamo osservato

**Il Pod è finito su un worker** (`desktop-worker2`), non sul control-plane. Il control-plane deve "timonare la nave" e ha un taint che tiene lontani i carichi applicativi:

```powershell
kubectl describe node desktop-control-plane | Select-String Taints
```

**Dopo il `delete` il Pod non è tornato.** Un Pod creato da solo non ha nessuno incaricato di ricrearlo. Per questo esiste il Deployment ([Lezione 2](lesson-2.md)).
