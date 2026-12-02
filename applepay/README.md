# Apple Pay → Finances

Cada vez que pagas con Apple Pay, una automatización de la app **Atajos** del
iPhone manda el importe y el comercio a Casa, y aparece en **Finances**.

- Los comercios que ya has clasificado van solos a su sección (Menjar, Fixes,
  Compres o Extres) y sale un aviso al abrir la app.
- Los comercios nuevos salen arriba en Finances, en la tarjeta **Apple Pay**:
  tocas la sección una vez y Casa la recuerda para la próxima.

No hace falta el plan Blaze ni Cloud Functions: el Atajo escribe directamente en
Firestore con un enlace secreto (`applePay/{token}/payments`), y las reglas solo
dejan que el dueño del enlace lea esos pagos.

## 1. Crea tu enlace en Casa

1. Abre Casa → **Finances** → abajo del todo, **Apunta els pagaments d'Apple Pay**.
2. Toca **Crea el meu enllaç** y luego **Copia l'enllaç**.

El enlace es personal: quien lo tenga puede añadirte pagos (no verlos). Si se te
escapa, toca **Fes un enllaç nou** y pega el nuevo en el Atajo.

## 2. Crea la automatización en el iPhone

1. App **Atajos** → pestaña **Automatización** → **Nueva automatización**
   (o el **+**).
2. Elige **Transacción**. Marca tus tarjetas de Apple Pay, deja todas las
   categorías y elige **Ejecutar inmediatamente**. Toca **Siguiente**.
3. **Nuevo atajo en blanco** → **Añadir acción** → busca
   **Obtener contenido de URL**.
4. Toca **URL** y pega el enlace que copiaste en Casa.
5. Toca la flechita **>** de la acción para ver más opciones:
   - **Método**: `POST`
   - **Cuerpo de la solicitud**: `JSON`
6. En el cuerpo, **Añadir campo nuevo** → **Diccionario**. Clave: `fields`.
   Toca ese diccionario y, dentro, añade tres campos de tipo **Diccionario**
   con estas claves y, dentro de cada uno, un campo **Texto** con la clave
   `stringValue`:

   | Diccionario | Texto `stringValue` = |
   |---|---|
   | `amount` | variable **Entrada del atajo** → tócala y elige **Importe** |
   | `merchant` | variable **Entrada del atajo** → tócala y elige **Comercio** |
   | `date` | variable **Fecha actual** → tócala y elige formato **ISO 8601** |

   Queda así (es lo que llega a Firestore):

   ```json
   { "fields": {
       "amount":   { "stringValue": "12,34 €" },
       "merchant": { "stringValue": "Mercadona" },
       "date":     { "stringValue": "2026-12-02T10:15:00+01:00" } } }
   ```

7. Toca **OK**. Listo.

## 3. Prueba

Paga algo con Apple Pay y abre Casa → Finances. El pago sale en la tarjeta
**Apple Pay** para que elijas la sección. Si no aparece, abre Atajos y ejecuta la
automatización a mano para ver el error (casi siempre es una clave mal escrita:
`fields`, `amount`, `merchant`, `date` y `stringValue`, en minúsculas excepto
la V).

## Despliegue

Solo hay que publicar `firestore.rules` (Firebase → Firestore → Reglas, o
`firebase deploy --only firestore:rules`). No hay funciones nuevas.
