# Lezione 10: il frontend in un container

## Obiettivo

Creare l'immagine `counter-frontend:1.0`: un web server che fornisce la pagina e inoltra `/api` al backend.

## Concetti

| Termine | Significato |
|---|---|
| **File statici** | HTML, JavaScript e CSS prodotti da `ng build`. |
| **nginx** | Web server che fornisce i file statici. |
| **Reverse proxy** | Il server riceve la richiesta e la inoltra a un altro servizio. In produzione prende il posto di `proxy.conf.json`. |
| **Fallback SPA** | Se il percorso richiesto non è un file, si risponde con `index.html` e se ne occupa Angular. |

In produzione `ng serve` non si usa: Node serve solo per compilare. L'immagine finale contiene nginx e i file statici.

## File da creare in `frontend`

- `Dockerfile`, a due stage:
  1. **build:** immagine Node (con Angular 19, `node:22-bookworm-slim`), `npm ci`, `npm run build`;
  2. **runtime:** immagine `nginx:alpine`, con i file compilati e la configurazione.
- `nginx.conf`, copiato in `/etc/nginx/conf.d/default.conf`.
- `.dockerignore`.

nginx cerca i file in `/usr/share/nginx/html` e ascolta sulla porta `80`. Il risultato della compilazione si trova sotto `dist/`: controlla in quale sottocartella c'è `index.html`.

## `proxy_pass` e il percorso

In un blocco `location /api/`, la presenza di un percorso in `proxy_pass` cambia ciò che arriva al backend:

| Configurazione | Richiesta `/api/counter` inoltrata come |
|---|---|
| `proxy_pass http://host:porta;` | `/api/counter` |
| `proxy_pass http://host:porta/;` | `/counter` |

## Il nome del backend

nginx risolve il nome indicato in `proxy_pass` **all'avvio**. Se non lo trova, termina con `host not found in upstream`. Nel cluster `counter-backend` esiste grazie al Service. Per provare con Docker sul PC si può far puntare quel nome al computer:

```powershell
docker build -t counter-frontend:1.0 .
docker run --rm -p 8080:80 --add-host counter-backend:host-gateway counter-frontend:1.0
```

Il backend deve essere raggiungibile sulla porta `3000` del PC (port-forward attivo). Poi apri `http://localhost:8080`.
