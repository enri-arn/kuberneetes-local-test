# Lezione 23: GitOps con Argo CD

## Obiettivo

Smettere di lanciare `helm upgrade` a mano: si fa commit e push, e il cluster si allinea da solo a quello che c'è su GitHub.

## Il problema

Oggi il cluster contiene quello che hai lanciato per ultimo dal tuo PC. Può non coincidere con Git (un `upgrade` dimenticato, un `-n` sbagliato, una modifica fatta al volo) e nessuno ti avvisa.

## GitOps

Git è la **descrizione di quello che vuoi**. Un programma nel cluster la confronta di continuo con la realtà e la allinea. È lo stesso principio dei controller: descrivi, qualcuno fa coincidere.

```text
tu: commit + push --> GitHub <--legge-- Argo CD --applica--> cluster
                                          ^
                                          └── confronta ciò che c'è in Git con ciò che gira
```

| Termine | Significato |
|---|---|
| **Argo CD** | il programma nel cluster che fa il confronto |
| **Application** | "prendi questa cartella di questo repository e mettila in questo namespace" |
| **Sync** | applicare al cluster quello che c'è in Git |
| **Synced / OutOfSync** | il cluster coincide con Git, oppure no |
| **Healthy / Degraded** | le risorse funzionano, oppure no |
| **auto-sync** | il sync parte da solo |
| **self-heal** | una modifica fatta a mano nel cluster viene annullata |
| **prune** | ciò che togli da Git viene cancellato anche dal cluster |

## Argo CD e Helm

Argo CD usa il tuo chart, ma **solo per generare gli YAML** (come `helm template`), poi li applica lui. Non crea release Helm. Da quando un ambiente è affidato ad Argo CD, non si usa più `helm upgrade` su quell'ambiente.

## Cosa non fa

Non costruisce le immagini Docker: distribuisce solo quello che è descritto in Git. La costruzione sarà compito della pipeline (lezione successiva).

## Passi

1. Accendere il cluster, sbloccare OpenBao, allineare il repository (`git pull`).
2. Installare Argo CD con Helm (`platform/argocd-values.yaml`).
3. Aprire l'interfaccia web.
4. Creare l'Application per `dev`, con sync manuale, e leggere le differenze.
5. Attivare auto-sync e self-heal e provarli.
6. Affidargli `prod`.
7. Facoltativo: l'interfaccia su `https://argocd.arvet.info`.

## Comandi

```powershell
helm repo add argo https://argoproj.github.io/argo-helm
helm repo update
helm search repo argo/argo-cd --versions | Select-Object -First 5
```
