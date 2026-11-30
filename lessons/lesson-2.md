# Lezione 2: il Deployment

## Obiettivo

Descrivere in un file YAML lo stato desiderato e lasciare che Kubernetes lo mantenga.

## Concetti

- **Deployment:** dichiari cosa vuoi (per esempio "4 Pod nginx") e Kubernetes lavora per mantenerlo.
- **ReplicaSet:** creato dal Deployment, mantiene il numero di Pod richiesto.
- **Label:** etichetta chiave/valore attaccata a un oggetto.
- **Selector:** il criterio con cui il Deployment riconosce i "suoi" Pod. Deve corrispondere alle label del template.
- **Template:** lo stampo con cui vengono creati i Pod.

La catena è: `Deployment → ReplicaSet → Pod`.

## Il file

[k8s/nginx-deployment.yaml](../k8s/nginx-deployment.yaml):

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 4            # quanti Pod vogliamo
  selector:
    matchLabels:
      app: web           # quali Pod gestisce questo Deployment
  template:              # lo "stampo" con cui crea i Pod
    metadata:
      labels:
        app: web         # l'etichetta messa sui Pod
    spec:
      containers:
        - name: nginx
          image: nginx:alpine
          ports:
            - containerPort: 80
```

Note:

- In YAML l'indentazione conta e si fa con spazi, non con tab.
- Conviene indicare sempre il tag dell'immagine. Senza tag viene usato `latest`, che cambia nel tempo.
- `containerPort` documenta la porta su cui ascolta il container.

## Comandi

```powershell
kubectl apply -f k8s/nginx-deployment.yaml --dry-run=server   # controlla senza creare
kubectl apply -f k8s/nginx-deployment.yaml                    # crea o aggiorna
kubectl get deployments
kubectl get replicasets
kubectl get pods -o wide
kubectl explain deployment.spec                               # documentazione dei campi
kubectl delete -f k8s/nginx-deployment.yaml                   # rimuove ciò che il file descrive
```

## Esperimenti e osservazioni

**Cancellare un Pod** (`kubectl delete pod <nome>`): ne compare subito uno nuovo, con un altro nome e l'età ripartita da zero. Non è il vecchio Pod resuscitato.

> I Pod sono sostituibili: ciò che scrivono al loro interno si perde. Per conservare `counter.txt` servirà un **volume**.

**Scalare:** si cambia `replicas` nel file e si riesegue `apply`. Con 4 repliche abbiamo ottenuto 2 Pod per worker. Lo scheduler cerca di distribuirli, ma è una preferenza, non una garanzia.
