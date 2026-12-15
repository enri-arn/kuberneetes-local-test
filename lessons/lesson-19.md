# Lezione 19: un secondo ambiente con lo stesso chart

## Obiettivo

Creare l'ambiente `prod` senza modificare il chart, solo aggiungendo un file di values.

## Concetti

| Cosa | Cambia tra ambienti? |
|---|---|
| Modelli in `helm/counter/templates/` | no |
| `values.yaml` (valori di base) | no |
| `helm/env/<ambiente>.yaml` | sì: repliche, porta, token cifrato |
| Namespace | sì: è quello indicato con `-n` |

Il token cifrato vale solo per il namespace per cui è stato creato: va rigenerato con `kubeseal -n <ambiente>`.

## Passi

1. Cifrare un token per `prod`.
2. Creare `helm/env/prod.yaml`.
3. Installare con `--wait` e verificare.
4. Confrontare i tre ambienti.

## Osservato

- Il nome di una release deve essere unico **dentro il namespace**: `counter` esiste sia in `dev` sia in `prod`, e `helm list -A` le mostra entrambe.
- Per un ambiente nuovo è bastato un file di values, senza toccare il chart.
- `-n` e `-f` vanno scelti in coppia: con `-n dev` e il file di `prod` il `SealedSecret` ha il namespace sbagliato e Helm non avvisa.

## Comandi

```powershell
helm template counter helm/counter -n prod -f helm/env/prod.yaml
helm install counter helm/counter -n prod --create-namespace -f helm/env/prod.yaml --wait
helm list -A
kubectl get pods,svc,pvc -A | Select-String counter
```
