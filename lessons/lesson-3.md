# Lezione 3: il backend NestJS in locale

## Obiettivo

Far funzionare il backend sul PC, prima di portarlo in Kubernetes.

## Creare il progetto

Dalla cartella principale:

```powershell
node -v                              # serve Node.js LTS
npx @nestjs/cli new backend
cd backend
npx nest g module counter
npx nest g controller counter
npx nest g service counter
```

## Specifica

| Chiamata | Comportamento | Risposta |
|---|---|---|
| `GET /counter` | legge il valore | `{ "value": 3 }` |
| `POST /counter/increment` | aggiunge 1 e salva | `{ "value": 4 }` |

## Regole

- La logica sui file sta nel **service**; il **controller** espone solo le rotte.
- Il percorso del file arriva dalla variabile d'ambiente `COUNTER_FILE`, con default `data/counter.txt`.
- Se il file non esiste, il valore è `0`.
- Prima di scrivere, la cartella deve esistere.
- Si usano `readFile`, `writeFile`, `mkdir` (da `node:fs/promises`) e `dirname` (da `node:path`).

## Perché la variabile d'ambiente

La configurazione che cambia da un ambiente all'altro va tenuta fuori dal codice. In locale il file sta in `data/`; nel cluster imposterai `COUNTER_FILE` su un percorso del volume, senza modificare il backend.

## Il file `.env`

Con `@nestjs/config`, `ConfigModule.forRoot()` carica in `process.env` le variabili scritte in `backend/.env`:

```
COUNTER_FILE=storage/counter.txt
```

- Usa `/` nei percorsi: funziona su Windows e Linux. Su Linux `\` non separa le cartelle, ma diventa parte del nome del file.
- `.env` è escluso da Git, quindi su un'altra macchina o in un container può non esserci: il codice deve avere un valore di default.
- `resolve()` di `node:path` accetta sia percorsi relativi sia assoluti.

## Un limite da conoscere: la concorrenza

L'incremento fa "leggi, somma, scrivi". Due richieste simultanee possono leggere lo stesso valore, e un incremento va perso. Succede anche con una sola replica; con più repliche è ancora più difficile da evitare. Nelle applicazioni reali si usa di solito un database con operazioni atomiche.

## Prova

```powershell
npm run start:dev
```

In un altro terminale:

```powershell
Invoke-RestMethod http://localhost:3000/counter
Invoke-RestMethod -Method Post http://localhost:3000/counter/increment
```

Riavvia il backend: il valore deve essere rimasto.

## Problema incontrato: Prettier e ``Delete `␍` ``

Windows termina le righe con due caratteri, **CRLF** (`\r\n`); Linux con uno, **LF** (`\n`). Il simbolo `␍` è il `\r` in più: Prettier per default vuole LF. Su Windows Git, con `core.autocrlf=true`, converte i file in CRLF quando li estrae.

Conviene usare LF, perché il backend girerà in un container Linux.

1. Convertire i file esistenti, dalla cartella `backend`:

   ```powershell
   npm run format
   ```

2. Far creare a VS Code i nuovi file in LF, in `.vscode/settings.json` nella cartella principale:

   ```json
   {
     "files.eol": "\n"
   }
   ```

3. Impedire a Git di riconvertirli, con un file `backend/.gitattributes`:

   ```
   * text=auto eol=lf
   ```
