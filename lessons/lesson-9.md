# Lezione 9: il frontend Angular in locale

## Obiettivo

Una pagina con il valore del contatore e un pulsante per incrementarlo, funzionante sul PC.

## Il problema dell'indirizzo

Il codice Angular viene eseguito **nel browser**, fuori dal cluster. Il browser non può risolvere `counter-backend`.

La soluzione è che il frontend chiami un percorso **relativo**, `/api/...`, sullo stesso server che gli ha fornito la pagina. Quel server inoltra la richiesta al backend:

| Ambiente | Chi inoltra `/api` | Verso |
|---|---|---|
| Sviluppo | il server di `ng serve` (proxy) | `http://localhost:3000` |
| Cluster | un web server nel container del frontend (reverse proxy) | `http://counter-backend:3000` |

Il codice Angular resta identico nei due ambienti. Inoltre il browser parla con un solo indirizzo, quindi non serve configurare **CORS** (le regole del browser per le chiamate verso un'origine diversa).

## Creare il progetto

Dalla cartella principale:

```powershell
npx @angular/cli new frontend --skip-git
```

`--skip-git` evita di creare un secondo repository (vedi [Lezione 7](lesson-7.md)).

## Specifica

- All'apertura la pagina mostra il valore: `GET /api/counter`.
- Il pulsante incrementa e aggiorna il valore: `POST /api/counter/increment`.
- Se la chiamata fallisce, la pagina mostra un messaggio.

## Regole

- Le chiamate HTTP stanno in un **service**; il componente gestisce solo la vista.
- Si usa `HttpClient`.
- Il valore mostrato sta in un **signal**, così la vista si aggiorna quando cambia.
- Nel codice non compaiono `localhost` né nomi di host.

## Il proxy di sviluppo

Il file `frontend/proxy.conf.json` dice al server di sviluppo dove inoltrare `/api`. Il backend non ha il prefisso `/api`, quindi il proxy deve toglierlo (`pathRewrite`). Il file va indicato in `angular.json` (opzione `proxyConfig` di `serve`) o con `ng serve --proxy-config proxy.conf.json`.

### Perché `localhost` e perché togliere `/api`

Il `target` è l'indirizzo visto da **chi inoltra la richiesta**, non dal browser. In sviluppo inoltra `ng serve`, un processo sul tuo PC, e `localhost:3000` è dove ascolta il port-forward (o il backend locale).

`localhost` significa sempre "la macchina, o il Pod, da cui parte la richiesta". Dentro il cluster il `localhost` del frontend sarà il Pod del frontend stesso: lì servirà il nome `counter-backend`.

`/api` è un prefisso che serve solo al server del frontend per distinguere le richieste da inoltrare da quelle a cui rispondere da sé (pagina, script, stili). Il backend ha solo le rotte `/counter`, quindi il prefisso va tolto prima di inoltrare.

## Il backend durante lo sviluppo

Si può usare quello nel cluster:

```powershell
kubectl port-forward service/counter-backend 3000:3000
```

oppure quello locale, con `npm run start:dev` nella cartella `backend`.

## Se il proxy non funziona

Interroga il server di sviluppo da terminale, senza passare dal browser:

```powershell
Invoke-WebRequest http://localhost:4200/api/counter
```

| Cosa ricevi | Causa probabile |
|---|---|
| HTML (la pagina `index.html`) | il proxy non è stato caricato: controlla dove si trova `proxyConfig` in `angular.json` |
| Errore `500` / `502` | il `target` non è raggiungibile: guarda il terminale di `ng serve` |
| Errore `404` | il percorso inoltrato è sbagliato: controlla `pathRewrite` |
| `{"value": ...}` | il proxy funziona |

Dopo aver modificato `angular.json` o `proxy.conf.json`, riavvia `ng serve`.

Un valore iniziale come `0` può nascondere un errore: se non gestisci il fallimento della chiamata, la pagina mostra un dato che non arriva dal backend.

## Prova

```powershell
cd frontend
npm start
```

Apri `http://localhost:4200`.
