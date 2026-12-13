# Lezione 16: i Namespace

## Obiettivo

Far girare nello stesso cluster una seconda copia dell'applicazione, di prova, separata da quella esistente.

## Concetti

| Termine | Significato |
|---|---|
| **Namespace** | Uno spazio con nome che raggruppa le risorse. |
| `default` | Il namespace usato se non ne indichi un altro. |
| `kube-system` | Il namespace dei componenti di Kubernetes. |

- In namespace diversi possono esistere risorse con lo stesso nome.
- Un Pod trova un Service del proprio namespace con il solo nome; per un altro namespace serve `<service>.<namespace>`.
- Di default un namespace **non** blocca il traffico di rete: separa i nomi, non è una barriera di sicurezza.
- Non tutto sta in un namespace: nodi e PersistentVolume valgono per l'intero cluster.

## Passi

1. Creare il namespace `test` e portarci il backend.
2. Capire cosa manca e perché.
3. Aggiungere il frontend e provare l'applicazione di test.
4. Cancellare il namespace.

## Osservato

- ConfigMap, Secret e PVC vanno creati in ogni namespace: senza il Secret richiesto il Pod resta in `CreateContainerConfigError`, e parte da solo appena il Secret compare.
- Un `SealedSecret` è cifrato per un nome e un namespace: per un altro ambiente va cifrato di nuovo con `kubeseal -n <nome>`, non basta modificare il file.
- Il frontend di `test` chiama il backend di `test`: il nome breve del Service si risolve nel namespace di chi chiama.
- Ogni namespace ha il suo PVC, quindi il suo contatore.

## Comandi

```powershell
kubectl get namespaces
kubectl create namespace <nome>
kubectl apply -n <nome> -f <file>
kubectl get pods -n <nome>
kubectl get pods -A                      # tutti i namespace
kubectl describe pod <nome-pod> -n <nome>
```
