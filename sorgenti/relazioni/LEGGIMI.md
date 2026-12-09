# Relazioni materiali–processi

Questa cartella è identica nei due repository: `materiali-design/sorgenti/relazioni/` e `processi-design/sorgenti/relazioni/`. Cambiano solo `config.json` e i file di dati.

## File

| File | Che cosa contiene | Chi lo modifica |
|---|---|---|
| `relazioni.json` | le relazioni documentate dalle fonti **di questo sito**: Lefteri nei Materiali, Thompson nei Processi | l'autore, a mano |
| `gemello/relazioni.json`, `gemello/indice.json` | copia locale delle relazioni e dell'elenco delle schede dell'altro sito | solo `sincronizza-gemello.js` |
| `gemello/origine.json` | data della copia, commit di origine, sha256 dei file copiati | solo `sincronizza-gemello.js` |
| `relazioni-comuni.js` | regole dei livelli, ruoli, unione delle due fonti, controlli | uguale nei due repository |
| `sincronizza-gemello.js` | aggiorna la copia del gemello leggendo l'altro repository in sola lettura | — |
| `verifica-relazioni.js` | controlli di integrità; non ha bisogno dell'altro repository | — |
| `config.json` | nome del sito, URL pubblici, percorso locale del gemello | — |

Ogni sito è la fonte autorevole delle proprie relazioni. Non si scrive mai nel repository dell'altro sito.

Se l'altro sito è offline o la sua cartella non c'è, questo sito continua a funzionare: usa l'ultima copia in `gemello/`.

## Una voce di `relazioni.json`

```json
{
 "id": "abs--galvanostegia--thompson",
 "materiale": "abs",
 "processo": "galvanostegia",
 "ruolo": "substrato",
 "qualifica": "condizionata",
 "condizioni": "dopo uno strato chimico preliminare",
 "fonte": { "libro": "thompson", "pagina": "364, 366", "testo": "Alcune plastiche, soprattutto l'ABS, dopo uno strato chimico.", "campo": "caratteristiche.materiali" },
 "verifica": { "stato": "proposta", "data": "2026-12-09" }
}
```

I campi `materiale` e `processo` contengono gli slug delle schede, cioè i nomi dei file senza `.html`.

L'`id` è sempre `materiale--processo--libro`.

**`ruolo`**

| Valore | Significato |
|---|---|
| `pezzo` | materiale del pezzo lavorato |
| `substrato` | materiale che riceve un rivestimento o una finitura |
| `deposito` | materiale depositato come rivestimento |
| `componente` | parte del prodotto finito, per esempio un'anima o un rivestimento tessile |

Le menzioni in cui il materiale è soltanto imitato, è attrezzatura (stampi, mandrini) o è ferramenta accessoria **non** diventano relazioni. Si registrano in `menzioniNonRelazioni`, con il motivo.

**`qualifica`**

È ciò che la fonte dice della relazione, non un giudizio.

| Valore | Quando |
|---|---|
| `prevalente` | la fonte usa «soprattutto», «i più comuni», «i più usati» o simili |
| `condizionata` | la fonte pone una condizione. Va scritta in `condizioni`: un grado o una lega, una variante del processo, un pretrattamento, un abbinamento obbligato |
| `speciale` | la fonte parla di usi o tecniche speciali, oppure dice che è in sviluppo |
| `nessuna` | la fonte cita il materiale senza qualificarlo |

**`verifica.stato`**

| Valore | Significato |
|---|---|
| `verificata` | approvata dall'autore. Solo queste voci compaiono nelle schede |
| `proposta` | letta e classificata, in attesa di approvazione |
| `dubbia` | il ruolo non è chiaro dalla fonte; decide l'autore |

**`livelloManuale`** è facoltativo e lo sceglie l'autore. Prevale sul livello calcolato.

**`esclusioni`**: elenco a parte per i casi in cui la fonte dice esplicitamente che un materiale **non** si usa. Esempio: MIM, «Alluminio e zinco no».

L'assenza di una relazione non significa incompatibilità: significa solo che le fonti non ne parlano.

## Livelli di compatibilità

Il livello di ogni coppia materiale–processo si calcola dalle voci **verificate** di entrambi i siti, con queste regole in ordine:

1. Se l'autore ha scelto un `livelloManuale`, vale quello.
2. Se non c'è nessuna voce verificata, il livello è **? Non verificata** e la coppia non si mostra come accertata.
3. Se una fonte la dice `speciale`, il livello è **◇ Specialistica**.
4. Se una fonte pone una condizione, il livello è **◐ In certe condizioni**: le condizioni prevalgono sulla prevalenza.
5. Se una fonte la dice `prevalente`, oppure due libri diversi la riportano, il livello è **● Tipica**.
6. In tutti gli altri casi il livello è **○ Documentata, livello da assegnare**.

Il livello si mostra sempre con simbolo e testo, mai con il solo colore.

## Procedure

**Aggiungere o modificare una relazione**

1. Modifica `relazioni.json` del sito a cui appartiene la fonte: Lefteri nei Materiali, Thompson nei Processi.
2. Esegui:

   ```bash
   cd sorgenti
   node relazioni/verifica-relazioni.js
   ```

3. Nel sito Materiali, una voce del Lefteri deve corrispondere a una voce `gemello` del campo «Si lavora con…» della scheda, e viceversa. Il controllo lo verifica per i materiali elencati in `copertura`.

**Sincronizzare dopo una modifica nell'altro sito**

```bash
cd sorgenti
node relazioni/sincronizza-gemello.js            # prova a vuoto: mostra che cosa cambierebbe
node relazioni/sincronizza-gemello.js --scrivi   # aggiorna gemello/
node relazioni/verifica-relazioni.js
```

Lo script si ferma senza scrivere se i dati dell'altro sito hanno errori: slug inesistenti, voci doppie, fonti mancanti, esclusioni in conflitto. Si ferma anche se nell'altro repository ci sono modifiche non salvate (senza commit) nei file da copiare: la copia deve sempre corrispondere al commit registrato in `gemello/origine.json`.

Se `relazioni-comuni.js` è diverso nei due repository, lo script lo segnala. Copia la versione aggiornata nell'altro repository.

**Aggiungere una scheda** (materiale o processo)

1. Crea la scheda come sempre.
2. Nell'altro repository esegui `sincronizza-gemello.js --scrivi`: l'elenco delle schede si aggiorna da solo.
