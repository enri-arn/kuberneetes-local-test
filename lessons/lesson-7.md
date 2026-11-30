# Lezione 7: mettere il progetto su GitHub

## Obiettivo

Avere tutto il progetto (`backend`, `k8s`, `lessons`) in un unico repository su GitHub.

## Concetti

| Termine | Significato |
|---|---|
| **Repository (repo)** | Una cartella di cui Git tiene la storia. I dati di Git stanno nella sottocartella `.git`. |
| **Commit** | Una fotografia dei file in un certo momento, con un messaggio. |
| **Remote** | Un'altra copia del repo, per esempio su GitHub. Di solito si chiama `origin`. |
| **Push** | Invia i commit locali al remote. |
| **.gitignore** | Elenco di file e cartelle che Git non deve salvare. |

## Ordine dei passi

1. Preparare il repo in locale.
2. Scegliere cosa ignorare.
3. Fare il primo commit.
4. Creare su GitHub un repo **vuoto**.
5. Collegarlo come remote e fare il push.

## Step 1: un solo repository

Il comando `nest new` ha creato un repo dentro `backend`. Un repo dentro un altro repo non viene salvato come una normale cartella, quindi ne teniamo uno solo, nella cartella principale.

Prima di eliminare una cartella `.git`, controlla di non perdere storia:

```powershell
git -C backend log
```

Se risponde che il branch non ha ancora nessun commit, non c'è niente da perdere. A quel punto:

```powershell
Remove-Item -Recurse -Force backend\.git
git init -b main
```

## Step 2: cosa ignorare

Il file `.gitignore` nella cartella principale esclude dipendenze (`node_modules`), output di compilazione (`dist`), configurazione locale (`.env`) e dati generati (`backend/data`).

## Step 3: primo commit

```powershell
git add .
git status
git commit -m "Primo commit"
```

Controlla sempre `git status` prima del commit, per vedere che cosa stai per salvare.

## Step 4 e 5: collegare GitHub e fare il push

Dopo aver creato il repo vuoto sul sito:

```powershell
git remote add origin <indirizzo del repo>
git push -u origin main
```

`-u` collega il branch locale a quello remoto: le volte successive basta `git push`.

## Le modifiche successive

```powershell
git add .
git commit -m "Cosa ho cambiato"
git push
```
