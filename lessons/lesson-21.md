# Lezione 21: i segreti in un archivio, con OpenBao e External Secrets

## Obiettivo

Smettere di tenere i token (anche cifrati) nei file del repository. Il valore sta in un archivio centrale, **OpenBao**, e un operatore del cluster, **External Secrets Operator** (ESO), lo copia in un Secret normale.

## Il problema che risolve

Con i Sealed Secrets (lezione 15 bis) il token cifrato sta in `helm/env/<ambiente>.yaml`, quindi in Git:

- per ogni ambiente va cifrato a mano, uno per uno;
- se perdi la chiave del controller, i token non si decifrano più;
- per cambiare un valore bisogna ricifrare e rifare l'upgrade.

Con un archivio centrale il valore sta **fuori da Git**; nel repository resta solo il *percorso* (per esempio `counter/dev`).

## Chi è chi

| Pezzo | Ruolo | Analogia con Azure |
|---|---|---|
| **OpenBao** | archivio dei segreti, con accessi e storico | Key Vault |
| **KV** (motore di OpenBao) | cartelle di coppie chiave/valore, es. `secret/counter/dev` | i secret del vault |
| **External Secrets Operator** | programma nel cluster che legge da OpenBao | il collegamento "Key Vault reference" |
| **SecretStore** | *come* raggiungere OpenBao (indirizzo, credenziale) | la connessione al vault |
| **ExternalSecret** | *cosa* copiare: quale chiave di OpenBao in quale Secret | il riferimento al singolo secret |

OpenBao è il fork open source di HashiCorp Vault (che non è più open source): stessa API, quindi ESO lo raggiunge con il suo provider `vault`.

```text
OpenBao  <--legge--  ESO  --crea/aggiorna-->  Secret counter-secret  -->  Pod backend
(il valore)         (operatore)                (normale, in cluster)     (envFrom, invariato)
                       ^
        SecretStore + ExternalSecret (nel chart, senza valori segreti)
```

Il Deployment del backend **non cambia**: continua a leggere `counter-secret`. Cambia chi lo produce: non più `SealedSecret`, ma `ExternalSecret`.

## Limiti da sapere

- OpenBao in **modalità dev** tiene i dati in memoria: se il Pod riparte, i segreti spariscono. Va bene per imparare, mai per dati veri.
- Il Secret creato da ESO è comunque un Secret Kubernetes (base64, protetto da RBAC): l'archivio sposta il valore fuori da Git, non lo nasconde dentro il cluster.
- Servono due installazioni in più nel cluster: più pezzi da mantenere.

## Passi

1. Installare OpenBao in modalità dev (namespace `openbao`).
2. Salvare un segreto in OpenBao.
3. Installare External Secrets Operator.
4. Creare SecretStore ed ExternalSecret in un namespace di prova e vedere comparire il Secret.
5. Portare la cosa nel chart `counter`, al posto del SealedSecret.
6. Capire come ESO si autentica (token fisso o account di servizio Kubernetes).

## Comandi

```powershell
helm repo add openbao https://openbao.github.io/openbao-helm
helm repo update
helm search repo openbao/openbao --versions | Select-Object -First 5
```

## Cosa abbiamo costruito

- OpenBao in modalità dev (release `openbao`, namespace `openbao`), con i segreti `secret/counter/dev` e `secret/counter/prod`.
- External Secrets Operator (release `external-secrets`, chart 2.15.0).
- Prova in `eso-test`: `SecretStore` + `ExternalSecret` (file `platform/eso-test-*.yaml`).
- `platform/openbao-clustersecretstore.yaml`: la connessione condivisa a OpenBao, per tutti i namespace. Il token sta in un Secret `openbao-token` nel namespace `external-secrets`, creato da comando e **non** in Git.
- Nel chart: `backend-externalsecret.yaml` al posto di `backend-sealedsecret.yaml`; nei values `backend.secretPath` (`counter/dev`, `counter/prod`) al posto di `encryptedApiToken`.
- `dev` migrato (revisione 9): il Secret è ora figlio di un ExternalSecret.

## Osservazioni

- Il Secret creato da ESO ha come proprietario l'ExternalSecret: se lo cancelli a mano ESO lo ricrea.
- Cambiare il valore in OpenBao aggiorna il Secret entro `refreshInterval` (1 minuto), senza file, Helm o `kubeseal`.
- Il Pod **non** vede il nuovo valore finché non riparte (`envFrom` si legge all'avvio): serve `kubectl rollout restart`.
- Errori incontrati: `key` e `property` inventati invece dei nomi veri di OpenBao (`SecretSyncedError`); campo `tokenSecretRef` al livello sbagliato del `ClusterSecretStore`; `--version` con la APP VERSION invece della CHART VERSION.
- La migrazione `SealedSecret` -> `ExternalSecret` è andata senza danni: Helm cancella il vecchio, ESO ricrea il Secret.

## Limiti attuali

- OpenBao in modalità dev tiene i dati **in memoria**: se il Pod riparte i segreti spariscono (vedi il recap per reinserirli).
- Il token `root` nel ClusterSecretStore è solo per imparare: serve una credenziale limitata (passo 6).
- Il ClusterSecretStore è utilizzabile da ogni namespace: `dev` potrebbe leggere `counter/prod`.
- `prod` è ancora alla revisione 3, con il SealedSecret: da migrare con `helm upgrade -n prod -f helm/env/prod.yaml`.
- Il namespace `default` (non Helm) usa ancora il SealedSecret.

## Da fare

- Migrare `prod`.
- Passo 6: autenticazione di ESO senza token `root` (Kubernetes auth con account di servizio e policy in sola lettura).
- OpenBao fuori dalla modalità dev (inizializzazione, sigillo, disco).
- Pulire il namespace `eso-test` e i file di prova.

## Seconda parte: OpenBao con disco

- Il passaggio da modalità dev a normale con `helm upgrade` è **fallito**: un StatefulSet non permette di aggiungere un disco dopo la creazione (campi immutabili). Si è disinstallato e reinstallato.
- Values in `platform/openbao-values.yaml`: disco da 1Gi, injector spento.
- `init` (una volta sola) crea chiave di sblocco e token `root`; salvati in `openbao-init.json`, fuori dal repository.
- `unseal` va ripetuto dopo ogni riavvio. Pod `0/1` = sigillato (la readiness esegue `bao status`).
- Il cassetto `secret/` (KV v2) va creato a mano: `bao secrets enable -path=secret kv-v2`.
- Il token `root` della modalità dev non vale più: il ClusterSecretStore è `InvalidProviderConfig` finché non si passa a Kubernetes auth.
- Le app restano su: i Secret già creati restano nel cluster anche se ESO non legge.

## Terza parte: ESO senza token fisso

- `platform/openbao-policy-counter-read.hcl`: sola lettura su `secret/data/counter/*`. Caricata con `bao policy write counter-read -`.
- Kubernetes auth attivata in OpenBao (`auth/kubernetes`), ruolo `eso`: l'account di servizio `external-secrets/external-secrets` riceve la policy `counter-read` (ttl 1h).
- Nel ClusterSecretStore `auth.kubernetes` (`mountPath: kubernetes`, `role: eso`, `serviceAccountRef`) al posto di `tokenSecretRef`.
- Il Secret `openbao-token` è stato cancellato: ESO continua a sincronizzare.

Osservazioni:

- Una policy vale alla lettera: senza `/*` il risultato era `deny` sui segreti sottostanti.
- `bao token capabilities` permette di provare una policy prima di usarla.
- Errori incontrati: `mountPath` con `auth/` ripetuto e nome del ruolo sbagliato. Il motivo vero stava nei log di ESO (`kubectl logs -n external-secrets deploy/external-secrets`), non in `describe`.
- Dopo molti fallimenti ESO riprova sempre più di rado: l'annotazione `force-sync` lo fa ripartire subito.

Restano da considerare: stessa policy per tutti gli ambienti (un ExternalSecret di `dev` potrebbe leggere `counter/prod`) e `unseal` manuale a ogni riavvio.

