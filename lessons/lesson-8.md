# Lezione 8: il Service

## Obiettivo

Dare al backend un nome e un indirizzo stabili, che restino validi anche quando i Pod cambiano.

## Il problema

Ogni Pod ha un proprio indirizzo IP, e un Pod sostituito ne riceve di solito uno diverso. Chi deve chiamare il backend (per noi, il frontend) non può inseguire quegli indirizzi.

## Concetti

| Termine | Significato |
|---|---|
| **Service** | Un indirizzo stabile che inoltra il traffico ai Pod. |
| **selector** | Le label che i Pod devono avere per ricevere traffico dal Service. |
| **port** | La porta su cui risponde il Service. |
| **targetPort** | La porta del container a cui il traffico viene inoltrato. |
| **ClusterIP** | Il tipo predefinito: raggiungibile solo dall'interno del cluster. |
| **DNS del cluster** | Permette di chiamare un Service per nome, per esempio `http://nome-del-service:3000`. |
| **EndpointSlice** | L'elenco degli indirizzi dei Pod che il Service sta usando in quel momento. |

Il Service non conosce il Deployment: sceglie i Pod solo in base alle **label**.

## Comandi

```powershell
kubectl apply -f k8s/backend-service.yaml
kubectl get services
kubectl describe service <nome>
kubectl get endpointslices
kubectl explain service.spec
```

## Provare dall'interno del cluster

Un Pod temporaneo, che viene eliminato quando esci:

```powershell
kubectl run test --rm -it --restart=Never --image=busybox -- sh
```

Dentro la shell:

```sh
wget -qO- http://<nome-del-service>:<porta>/counter
wget -qO- --post-data="" http://<nome-del-service>:<porta>/counter/increment
exit
```

## Cosa abbiamo osservato

- Dopo la cancellazione del Pod, l'IP in EndpointSlice è cambiato, mentre nome e indirizzo del Service sono rimasti gli stessi.
- Per qualche istante sono comparsi due IP: il Pod in chiusura e il sostituto. `Recreate` vale per gli aggiornamenti del Deployment; se cancelli un Pod a mano, il sostituto viene creato subito.
- Il nome del Service è risolto dal DNS **del cluster**. Il tuo PC e il browser non lo usano, e un indirizzo `ClusterIP` non è raggiungibile dall'esterno.

## Service e port-forward

`kubectl port-forward service/<nome> ...` sceglie comunque un solo Pod all'avvio, quindi si interrompe se quel Pod viene sostituito. La stabilità del Service vale per il traffico **dentro il cluster**. Come raggiungere l'applicazione dall'esterno lo vedremo più avanti.
