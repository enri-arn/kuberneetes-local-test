# Lezione 15 bis: conservare i segreti

## Due problemi diversi

| Problema | Si risolve con |
|---|---|
| Non ricordo quali Secret servono, e non posso metterli in Git | un file **cifrato** o un **archivio esterno** |
| Troppe persone possono leggere i Secret nel cluster | i permessi (**RBAC**), limitando anche `exec` |

Nessuno strumento nasconde un valore a chi amministra il cluster: l'applicazione deve poterlo leggere.

## Strumenti open source

| Strumento | Idea | Quando |
|---|---|---|
| **Sealed Secrets** | in Git va un file cifrato, che solo il cluster sa decifrare | semplice, ottimo per iniziare |
| **SOPS** | cifra i file con una chiave tua, anche fuori da Kubernetes | simile, con la chiave gestita da te |
| **OpenBao** + **External Secrets Operator** | archivio centrale, come Key Vault; un operatore copia i valori nei Secret | più completo e più complesso (dopo Helm) |

HashiCorp Vault è molto diffuso ma non è più open source: OpenBao è nato da un suo fork.

## Come funziona Sealed Secrets

```text
valore --kubeseal--> SealedSecret (cifrato, va in Git)
                          | kubectl apply
                          v
                 controller nel cluster --decifra--> Secret --> Pod
```

## Installazione (versione 0.41.2)

Il controller, nel cluster:

```powershell
kubectl apply -f https://github.com/bitnami/sealed-secrets/releases/download/v0.41.2/controller.yaml
kubectl get deployment sealed-secrets-controller -n kube-system
```

Il comando `kubeseal`, sul PC:

```powershell
curl.exe -L -o "$env:TEMP\kubeseal.tar.gz" https://github.com/bitnami/sealed-secrets/releases/download/v0.41.2/kubeseal-0.41.2-windows-amd64.tar.gz
tar -xzf "$env:TEMP\kubeseal.tar.gz" -C "$HOME\.local\bin" kubeseal.exe
kubeseal --version
```

## Passi

1. Installare controller e `kubeseal`.
2. Cifrare `counter-secret` in un file dentro `k8s/`.
3. Eliminare il Secret creato a mano e applicare il file.
4. Salvare la chiave del controller fuori dal repository.

## Attenzione alla chiave

Il controller decifra con una chiave privata che sta nel cluster. **Se il cluster viene resettato, i file cifrati non si possono più decifrare** senza una copia della chiave. La copia non va mai in Git.

Salvare la chiave, fuori dal repository:

```powershell
kubectl get secret -n kube-system -l sealedsecrets.bitnami.com/sealed-secrets-key -o yaml > "$HOME\sealed-secrets-key-backup.yaml"
```

Il controller aggiunge una chiave nuova ogni 30 giorni: ripetere ogni tanto il salvataggio.

Ripristinarla su un cluster nuovo, dopo aver installato il controller:

```powershell
kubectl apply -f "$HOME\sealed-secrets-key-backup.yaml"
kubectl delete pod -n kube-system -l name=sealed-secrets-controller
```

## Osservato

- Nel file cifrato restano leggibili nome, namespace e nomi delle chiavi; i valori no.
- Applicando il `SealedSecret`, il controller crea il `Secret` normale con il nome indicato in `template.metadata`.
- Il file cifrato vale solo per quel nome e quel namespace.
