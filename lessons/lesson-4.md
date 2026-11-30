# Lezione 4: il backend in un container

## Obiettivo

Creare l'immagine Docker del backend e provarla, prima di portarla nel cluster.

## Concetti

| Termine | Significato |
|---|---|
| **Immagine** | Il pacchetto con l'applicazione e tutto ciò che serve per eseguirla. |
| **Container** | Un'immagine in esecuzione. |
| **Dockerfile** | La ricetta con cui si costruisce l'immagine. |
| **Build multi-stage** | Uno stage compila, un secondo contiene solo ciò che serve a eseguire: l'immagine finale è più piccola. |
| **Cache dei layer** | Ogni istruzione crea un layer, riusato se non cambia nulla. |
| **`.dockerignore`** | Elenca i file da non inviare al processo di build. |
| **Volume** | Spazio dati che sopravvive alla cancellazione del container. |

## Il Dockerfile, in breve

Si trova in [backend/Dockerfile](../backend/Dockerfile).

**Stage `build`**

- Copia prima `package.json` e `package-lock.json` ed esegue `npm ci`: se cambia solo il codice, le dipendenze restano in cache.
- Copia il resto, compila, poi rimuove le dipendenze di sviluppo con `npm prune --omit=dev`.

**Stage `runtime`**

- Imposta le variabili d'ambiente, tra cui `COUNTER_FILE=/app/data/counter.txt`.
- Copia dallo stage precedente solo `package.json`, `node_modules` e `dist`.
- Crea `/app/data` e la assegna all'utente `node`.
- Esegue l'app come utente `node`, non come `root`.
- `EXPOSE` documenta la porta, non la pubblica.

## `.dockerignore`

`COPY . .` copia tutto ciò che si trova nella cartella. Vanno esclusi i file generati sul PC (che possono essere incompatibili con Linux), la configurazione locale e i dati.

## Comandi

Dalla cartella `backend`:

```powershell
docker build -t counter-backend:1.0 .
docker run --rm --name counter -p 3000:3000 -v counter-data:/app/data counter-backend:1.0
```

| Opzione | Significato |
|---|---|
| `-t nome:tag` | nome e versione dell'immagine |
| `--rm` | elimina il container quando si ferma |
| `-p 3000:3000` | porta del PC : porta del container |
| `-v counter-data:/app/data` | monta il volume `counter-data` nella cartella dei dati |

## Prova

1. Incrementa il contatore.
2. Ferma il container con `Ctrl+C`.
3. Riavvialo con lo stesso comando e leggi il valore.
4. Ripeti senza `-v` e osserva la differenza.
