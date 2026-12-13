# Lezione 17: Helm e i chart

## Obiettivo

Installare, modificare e rimuovere un'applicazione con un solo comando, usando un chart già pronto.

## Concetti

| Termine | Significato |
|---|---|
| **Chart** | Il pacchetto con i manifest a modello e i valori predefiniti. |
| **Values** | I valori che si possono cambiare: repliche, immagine, porte... |
| **Release** | Un'installazione di un chart, con un suo nome. |
| **Revisione** | Ogni installazione o modifica di una release. |

Lo stesso chart si può installare più volte, con nomi o namespace diversi.

Il chart di prova è **podinfo**, una piccola applicazione web fatta per esercitarsi.

## Passi

1. Installare il chart e guardare cosa ha creato.
2. Cambiare dei valori e aggiornare la release.
3. Tornare indietro e disinstallare.

## Osservato: i valori non si sommano

Dopo `--set replicaCount=3`, un secondo `upgrade` con il solo `--set ui.message=...` ha riportato i Pod a 1. Quando si passano dei valori a `upgrade`, la release è calcolata da **valori del chart più quelli di quel comando**: quelli passati prima si perdono.

Per questo conviene tenere tutti i valori in un file (`-f <file>.yaml`), da salvare in Git.

## Osservato: rollback e uninstall

- `helm rollback` crea una revisione nuova, copia di quella indicata. Il file di values non cambia: va riallineato a mano.
- `helm uninstall` rimuove insieme le risorse della release.
- Il namespace creato con `--create-namespace` resta, vuoto: si elimina con `kubectl delete namespace`.

## Comandi

```powershell
helm show values <chart>                 # cosa si può configurare
helm install <release> <chart> -n <ns> --create-namespace
helm list -A                             # release installate
helm get manifest <release> -n <ns>      # gli YAML applicati davvero
helm upgrade <release> <chart> -n <ns> --set <chiave>=<valore>
helm history <release> -n <ns>
helm rollback <release> <revisione> -n <ns>
helm uninstall <release> -n <ns>
```
