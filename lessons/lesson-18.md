# Lezione 18: il tuo chart

## Obiettivo

Trasformare i file di `k8s/` in un chart, per installare l'applicazione con un comando.

## Struttura di un chart

```text
helm/counter/
  Chart.yaml        nome e versione del chart
  values.yaml       i valori predefiniti
  templates/        i manifest, con dei segnaposto
```

## Segnaposto

`{{ ... }}` viene sostituito da Helm prima di inviare il file al cluster.

| Scrittura | Cosa inserisce |
|---|---|
| `{{ .Values.a.b }}` | il valore `b` sotto `a` in `values.yaml` |
| `{{ .Release.Name }}` | il nome della release |
| `{{ .Release.Namespace }}` | il namespace |
| `{{ .Values.a.b \| quote }}` | il valore tra virgolette |

## Passi

1. Creare il chart con la sola ConfigMap e renderlo senza installare.
2. Aggiungere il resto del backend e installare in un namespace nuovo.
3. Aggiungere il frontend.
4. Gestire il Secret.
5. Ambienti diversi con file di values diversi.

## Osservato

- `deployed` significa che Helm ha consegnato i manifest al cluster, **non** che i Pod funzionano. Lo stato si controlla con `kubectl`, oppure si chiede a Helm di aspettare con `--wait`.
- Senza il Secret nel namespace, il Pod resta in `CreateContainerConfigError`.
- I segreti cambiano da ambiente ad ambiente: il modello sta nel chart, il valore cifrato nel file di values di quell'ambiente.

## Errori incontrati

- `image: nome: {{ ... }}` con uno spazio dopo i due punti dà `mapping values are not allowed`.
- La porta che cambia tra ambienti è quella del **Service** (`port`), non quella del container: nginx ascolta sempre sull'`80`.
- I tag delle immagini vanno tra virgolette (`"1.0"`), altrimenti YAML li legge come numeri.
- `lint` controlla che il chart sia valido, non che l'applicazione funzioni: conviene leggere l'output di `helm template`.

## Proteggere i dati

- `helm uninstall` cancella anche il PVC, e con lui i dati.
- Con l'annotazione `helm.sh/resource-policy: keep` il PVC resta, e il successivo `install` lo riusa.
- Un `install` lanciato mentre il vecchio PVC è ancora in cancellazione lascia il Pod `Pending`: `uninstall --wait` lo evita, `upgrade` lo ripara.

## Comandi

```powershell
helm lint helm/counter                   # controlla errori
helm template counter helm/counter       # mostra gli YAML generati, senza installare
```
