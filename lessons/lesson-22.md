# Lezione 22: HTTPS con un certificato vero (ACME, DNS-01)

## Obiettivo

Aprire l'app in HTTPS con un certificato valido di Let's Encrypt, richiesto e rinnovato da solo.

## Concetti

**ACME** è il protocollo con cui un programma chiede un certificato senza interventi a mano. L'autorità (Let's Encrypt, gratuita) vuole una prova che il dominio sia tuo.

Con la sfida **DNS-01** la prova è un record `TXT` che solo chi controlla il DNS può creare. Il cluster non deve essere raggiungibile da internet.

```text
cert-manager --"certificato per dev.arvet.info"--> Let's Encrypt
Let's Encrypt --"crea questo record TXT"--------> cert-manager
cert-manager --crea il record (API)-------------> Cloudflare
Let's Encrypt --legge il record, ok-------------> certificato
cert-manager --lo salva-------------------------> Secret TLS --> Gateway
```

| Oggetto | Cosa dice |
|---|---|
| **ClusterIssuer** | a chi chiedere e come dimostrare il possesso |
| **Certificate** | quale certificato voglio |
| **Order / Challenge** | i passaggi intermedi, utili per capire gli errori |
| **Secret** `kubernetes.io/tls` | certificato e chiave privata |

## Dominio e DNS

- `arvet.info` registrato su Squarespace; il DNS è delegato a Cloudflare (piano Free).
- Registrar e DNS sono due cose diverse: i **nameserver** dicono chi risponde per il dominio.
- DNSSEC va spento **prima** di cambiare i nameserver.
- Copiati solo i `TXT` che dichiarano che dal dominio non parte posta (SPF, DMARC, DKIM).
- "Nameserver Registration" non serve: è per chi gestisce server DNS propri.
- La propagazione dipende dal TTL della vecchia risposta (qui 6 ore).

## Passi

1. Dominio e delega a Cloudflare. **Fatto.**
2. Installare cert-manager (`platform/cert-manager-values.yaml`, `crds.enabled: true`). **Fatto** (v1.22.0).
3. Creare un token API Cloudflare limitato al dominio e salvarlo in OpenBao. **Fatto** (scade a dicembre 2027).
4. Portarlo nel cluster con un ExternalSecret. **Fatto** (policy `certmanager-read`, ruolo `eso` con due policy, `platform/cloudflare-externalsecret.yaml`).
5. ClusterIssuer di prova (staging) e primo Certificate. **Fatto** (`platform/clusterissuer-staging.yaml`, `certificate-staging.yaml`; certificato per `dev.arvet.info` e `prod.arvet.info`).
6. ClusterIssuer di produzione. **Fatto** (`clusterissuer-prod.yaml`, `certificate-prod.yaml`, Secret `arvet-info-prod-tls`).
7. Listener HTTPS sul Gateway e HTTPRoute con i nomi veri. **Fatto**: `https://dev.arvet.info` e `https://prod.arvet.info`.

## Da sapere

- Usare prima lo **staging** di Let's Encrypt: la produzione ha limiti sul numero di richieste.
- I nomi dei certificati sono pubblici (Certificate Transparency).
- Il token API è un segreto vero: mai nel repository, mai in chat.

## Comandi

```powershell
helm repo add jetstack https://charts.jetstack.io
helm install cert-manager jetstack/cert-manager --version v1.22.0 -n cert-manager --create-namespace -f platform/cert-manager-values.yaml --wait
```

## Errori utili

- Token Cloudflare: una seconda policy con *All zones* avrebbe aperto il DNS di tutti i domini. Una sola policy, sul solo `arvet.info`, con DNS Edit e Zone Read.
- Policy OpenBao scritta come `cert-manager/*`: il percorso completo è `secret/data/cert-manager/*`.
- `bao write` su un ruolo lo riscrive per intero: vanno ripetuti tutti i campi.
- Sfide ferme su "DNS record not yet propagated" anche se il record si vedeva da fuori: il resolver del cluster ricordava ancora i vecchi nameserver (Squarespace). Si è risolto con `extraArgs` in `platform/cert-manager-values.yaml` (`--dns01-recursive-nameservers-only` e `--dns01-recursive-nameservers=1.1.1.1:53,8.8.8.8:53`).
- Il warning di Cloudflare sulle virgolette nei `TXT` `_acme-challenge` è innocuo; quei record li gestisce e li cancella cert-manager.

## Passo 7 in breve

- `platform/gateway.yaml`: secondo listener `https`, porta 443, `tls.mode: Terminate`, certificato `arvet-info-prod-tls`. Il Gateway decifra; verso i Pod si va in HTTP.
- Cloudflare: record `A` `dev` e `prod` verso `127.0.0.1`, **DNS only**. Funzionano solo dal proprio PC.
- `gateway.host` nei values: `dev.arvet.info`, `prod.arvet.info`.
- La porta 443 non rispondeva: Docker Desktop non apre una porta aggiunta a un Service esistente. Si è cancellato il Service di Envoy, ricreato dal controller.
- `curl.exe --resolve nome:443:127.0.0.1` prova HTTPS saltando il DNS.
- `Resolve-DnsName` falliva per la cache del DNS del provider (vecchia delega), mentre `1.1.1.1` rispondeva correttamente.

