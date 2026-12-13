# Lezione 14: readiness e liveness probe

## Obiettivo

Far controllare a Kubernetes se l'applicazione risponde davvero, non solo se il container è partito.

## Concetti

| Termine | Domanda che fa | Se il controllo fallisce |
|---|---|---|
| **readinessProbe** | Può ricevere traffico? | Il Pod resta acceso ma il Service non gli manda richieste. |
| **livenessProbe** | È ancora vivo? | Il container viene riavviato. |

Senza probe, un container avviato è considerato pronto. Durante un rollout, una versione che parte ma non risponde sostituirebbe quella funzionante.

Una probe può fare una richiesta HTTP (`httpGet`), aprire una connessione (`tcpSocket`) o eseguire un comando (`exec`). Cominciamo con `httpGet`.

## Forma nel manifest

Va dentro il container, allo stesso livello di `ports` e `resources`.

```yaml
readinessProbe:
  httpGet:
    path: <percorso da chiamare>
    port: <porta del container>
  initialDelaySeconds: <attesa prima del primo controllo>
  periodSeconds: <ogni quanto ripetere>
```

## Passi

1. Aggiungere una `readinessProbe` al Deployment del frontend ed eseguire `apply`.
2. Verificare che i Pod siano pronti.
3. Rompere di proposito la probe e osservare il rollout.
4. Aggiungere una `livenessProbe`, poi provocare un guasto dentro un solo Pod e osservarlo.

## Esercizio: le probe del backend

Aggiungere da soli readiness e liveness al backend. Quale percorso e quale porta? Che cosa succederebbe alla liveness se `counter.txt` contenesse un testo non valido?

## Cosa deve controllare ogni probe

- **Liveness:** solo se un riavvio può risolvere, cioè se il processo è bloccato. Non deve dipendere da file, database o altri servizi: con un database giù, tutti i Pod si riavvierebbero senza motivo.
- **Readiness:** se il Pod può servire richieste adesso. Può controllare l'indispensabile.
- Il corretto funzionamento di tutti gli endpoint si verifica con test e monitoraggio, non con le probe.
- Nelle applicazioni reali si usano endpoint dedicati e leggeri (per esempio `/health`).

Con `counter.txt` non valido e liveness su `/counter`, il backend si riavvia di continuo senza risolvere.

## Osservato con la liveness

- Il container è stato riavviato, il Pod no: stesso nome, stesso IP, `RESTARTS` a 1.
- Il container riavviato riparte dall'immagine, quindi il file cancellato è tornato.
- Prima che la probe fallisca tre volte di fila passa un po' di tempo: nel frattempo il browser può ricevere l'errore (`403`).

## Osservato con la readiness rotta

- Il Pod nuovo resta `Running` ma `0/1`: il container è partito, l'applicazione non è considerata pronta.
- Il rollout si ferma e i Pod vecchi continuano a ricevere il traffico.
- Il Pod non pronto non compare tra gli endpoint del Service, ma occupa comunque le sue `requests`.
- Rimettendo il template di prima, Kubernetes riusa il ReplicaSet esistente e non crea Pod nuovi.

## Comandi

```powershell
kubectl get pods -w                   # colonna READY
kubectl describe pod <nome>           # sezione Events: perché la probe fallisce
kubectl rollout status deployment/counter-frontend
kubectl get endpoints counter-frontend   # a quali Pod il Service manda traffico
```
