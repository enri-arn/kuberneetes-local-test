# Lezione 20: un solo ingresso con Gateway API

## Obiettivo

Raggiungere i tre ambienti da un unico punto d'ingresso, scegliendo l'ambiente con il nome dell'indirizzo, per esempio `dev.localhost` e `prod.localhost`.

## Perché non Ingress

`ingress-nginx`, il controller più diffuso, è stato ritirato a marzo 2026: niente più aggiornamenti né correzioni di sicurezza. L'indicazione della comunità è passare a **Gateway API**, il successore di Ingress. Come controller usiamo **Envoy Gateway**, che si installa con Helm.

## Concetti

| Risorsa | Cosa fa | Chi la crea |
|---|---|---|
| **GatewayClass** | dice quale controller gestisce i Gateway | installazione |
| **Gateway** | l'ingresso: su quali porte e nomi ascolta | una sola volta |
| **HTTPRoute** | la regola: "questo nome va a questo Service" | ogni applicazione |

```text
browser --> Gateway (un solo ingresso)
              |-- dev.localhost  --> HTTPRoute in dev  --> Service counter-frontend
              |-- prod.localhost --> HTTPRoute in prod --> Service counter-frontend
```

Il Gateway è condiviso e sta in un namespace suo; l'HTTPRoute vive accanto al Service che raggiunge, quindi può stare nel chart.

## CRD e controller

Kubernetes conosce di serie Pod, Service, Deployment. Una **CRD** (CustomResourceDefinition) gli insegna un tipo nuovo, per esempio `Gateway` o `HTTPRoute`; un **controller** è il programma che agisce quando uno di quegli oggetti compare. Anche il `SealedSecret` della lezione 15 bis è un tipo aggiunto da una CRD.

Il nome come `gateway.networking.k8s.io` non è un indirizzo DNS: è il **gruppo** dell'API, scritto a forma di dominio per evitare che due progetti scelgano lo stesso nome.

## Nomi `.localhost`

Qualunque nome che finisce in `.localhost` punta all'indirizzo `127.0.0.1` per standard, senza modificare il file `hosts`. Per nomi inventati diversi (per esempio `dev.counter.test`) servirebbe una riga in `C:\Windows\System32\drivers\etc\hosts`, con permessi di amministratore.

## Passi

1. Installare Envoy Gateway con Helm.
2. Creare GatewayClass e Gateway.
3. Aggiungere un HTTPRoute al chart, con il nome dell'indirizzo preso dai values.
4. Aprire i tre ambienti dallo stesso ingresso.

## Comandi

```powershell
helm install eg oci://docker.io/envoyproxy/gateway-helm --version v1.10.1 -n envoy-gateway-system --create-namespace --wait
kubectl get pods -n envoy-gateway-system
kubectl get crd | Select-String gateway
kubectl get gatewayclass,gateway,httproute -A
```

## Cosa abbiamo costruito

- `platform/gateway.yaml`: GatewayClass `eg` e Gateway `ingresso` (porta 8090), nel namespace `envoy-gateway-system`. Si applica una volta sola, non fa parte del chart.
- `helm/counter/templates/frontend-httproute.yaml`: la regola, dentro il chart. Il nome viene da `gateway.host` nei values di ogni ambiente.
- `helm/env/dev.yaml` e `prod.yaml`: `gateway.host` = `dev.localhost` / `prod.localhost`.

Risultato: `http://dev.localhost:8090` e `http://prod.localhost:8090` arrivano allo stesso ingresso. Ognuno ha il suo contatore (dev 30, prod 3 al momento della prova). Un nome senza regola, come `altro.localhost:8090`, risponde 404.

I Service `LoadBalancer` per ambiente (8080, 8082, 8083) funzionano ancora: con il Gateway sono ridondanti, ma li lasciamo come confronto.

## Osservazioni

- Il Gateway sceglie l'ambiente **dal nome** dell'indirizzo, non dalla porta.
- `kubectl get gateway` mostra `PROGRAMMED`; `kubectl get httproute` non ha colonne di stato, per vederle serve `-o yaml` (`Accepted`, `ResolvedRefs`).
- Il controller crea da solo il Pod Envoy e il Service `LoadBalancer` quando applichi un Gateway.

## Errore istruttivo: `-n dev` con `-f prod.yaml`

Un `helm upgrade -n dev -f helm/env/prod.yaml` è andato a buon fine, senza alcun avviso. Effetti:

- la route di `dev` ha preso il nome `prod.localhost`, e `prod.localhost:8090` rispondeva con il contatore di **dev**;
- il Service di `dev` è passato alla porta 8083 e i frontend a 2;
- il token cifrato per `prod` non si decifra in `dev`: il SealedSecret ha dato `ErrUnsealFailed`.

Il cluster sembrava "funzionare", ma era l'ambiente sbagliato. Si è riconosciuto confrontando `helm list -A` (la revisione di `prod` non era cambiata) e `helm get values counter -n dev`. Correzione: rifare i due upgrade, ciascuno con la sua coppia. Il SealedSecret è tornato `Unsealed`.

Regola: prima di un `upgrade`, rileggi che `-n` e il file `-f` portino lo stesso nome.

