# Lezione 0: creare il cluster

## Obiettivo

Avere un cluster Kubernetes locale a tre nodi con Docker Desktop per Windows.

## L'applicazione che vogliamo costruire

- Un frontend **Angular** con un contatore.
- Un backend **NestJS** che salva il valore in `counter.txt`.
- Il file `counter.txt` conservato su un **volume**.

## Concetti

| Termine | Significato |
|---|---|
| **Kubernetes** | Sistema che esegue e tiene in vita applicazioni in container su una o più macchine. In greco significa "timoniere". |
| **Cluster** | L'insieme delle macchine gestite da Kubernetes. |
| **Nodo** | Una macchina del cluster. |
| **Control-plane** | Il nodo che gestisce il cluster e decide cosa gira dove. |
| **Worker** | I nodi su cui girano le applicazioni. |
| **kind** | *Kubernetes IN Docker*: simula ogni nodo con un container Docker. |
| **kubectl** | Il comando con cui parli con il cluster. |

## Prerequisiti

- Docker Desktop con l'opzione *Settings → General → Use containerd for pulling and storing images* attiva.
- WSL aggiornato, in modo che Docker usi **cgroup v2** (il meccanismo di Linux per limitare le risorse dei container).

Per aggiornare WSL, chiudi Docker Desktop ed esegui:

```powershell
wsl --update
wsl --shutdown      # arresta tutte le distro WSL: salva prima il lavoro aperto
wsl --version
```

Dopo aver riaperto Docker Desktop:

```powershell
docker info --format '{{.CgroupVersion}}'   # deve rispondere 2
```

## Creazione

In Docker Desktop, sezione Kubernetes, *Create cluster*:

- Tipo: **kind** (l'opzione Kubeadm crea un solo nodo)
- Nodi: **3**
- Versione: **1.36.1**
- *Show system containers*: disattivato

Cambiare numero di nodi o versione ricrea il cluster e cancella tutto ciò che contiene. Per questo le configurazioni vanno salvate in file YAML.

## Verifica

```powershell
kubectl config current-context    # a quale cluster sta parlando kubectl
kubectl get nodes -o wide         # elenco dei nodi
```

Risultato atteso: contesto `docker-desktop` e tre nodi `Ready`:

- `desktop-control-plane`
- `desktop-worker`
- `desktop-worker2`

## Problema incontrato: "Kubernetes failed to start"

Con Docker Desktop 4.100.1 e Kubernetes **1.37.0** il cluster non partiva. Nei log:

```
your configuration file uses an old API spec: "kubeadm.k8s.io/v1beta3"
Please use kubeadm v1.36 instead
```

**kubeadm** è lo strumento che inizializza Kubernetes dentro ogni nodo. Il file di configurazione generato da Docker Desktop era in un formato che la 1.37 non accetta.

**Soluzione:** aggiornare WSL (passato da 2.3.26, con cgroup v1, a 3.0.5, con cgroup v2) e scegliere Kubernetes 1.36.1.

I log di Docker Desktop si trovano in `%LOCALAPPDATA%\Docker\log\host\`; l'errore era in `monitor.log`.

> Se devi ripristinare il cluster, usa le opzioni della sezione Kubernetes. *Reset to factory defaults* e *Clean / Purge data* cancellano anche i tuoi altri container e dati Docker.
