# Spec Delta

## Purpose

Define la carga inicial del catálogo desde `data/productos.csv`: qué se conserva, qué se corrige, qué se aparta y cómo se informa el resultado, de forma idempotente y sin adivinar datos.

## ADDED Requirements

### Requirement: Carga con un solo comando
El sistema SHALL ejecutar la carga inicial con un único comando documentado en el README, que lee `data/productos.csv` y lo carga en la base de datos.

#### Scenario: Ejecución sobre una base migrada
- **WHEN** se ejecuta el comando de carga sobre una base de datos migrada
- **THEN** el catálogo queda cargado y se muestra un resumen

### Requirement: Ninguna fila se pierde
El sistema SHALL registrar cada fila del CSV en una tabla de importación con su número de línea, su contenido original, su estado (cargada, normalizada, rechazada, duplicada o ya existente) y los motivos.

#### Scenario: Trazabilidad de todas las filas
- **WHEN** termina la carga del CSV de 120 filas de datos
- **THEN** existen 120 registros de importación, uno por fila, cada uno con su estado y motivos

### Requirement: Solo las filas válidas llegan al catálogo
El sistema SHALL cargar en el catálogo únicamente las filas con datos completos, bien formados y coherentes entre sí, y SHALL rechazar las demás indicando el motivo, sin corregirlas. Las reglas concretas se definen en los escenarios.

#### Scenario: UPC en notación científica
- **WHEN** una fila trae el UPC `4.24E+11`
- **THEN** la fila queda rechazada con el motivo UPC inválido y no entra al catálogo

#### Scenario: UPC con una letra
- **WHEN** una fila trae el UPC `32871O122691`
- **THEN** la fila queda rechazada y el UPC no se corrige

#### Scenario: Categoría o subcategoría vacía
- **WHEN** una fila no trae categoría o no trae subcategoría
- **THEN** la fila queda rechazada con el motivo correspondiente

#### Scenario: Código de categoría con guion
- **WHEN** una fila indica la categoría `A-B` y la subcategoría `A-B-1`
- **THEN** la fila queda rechazada porque el código de categoría no puede contener guion, de modo que la categoría de una subcategoría sea siempre inequívoca

#### Scenario: Carácter nulo
- **WHEN** una fila trae un carácter nulo en cualquier campo
- **THEN** la fila queda rechazada con ese motivo, se guarda su contenido original con el carácter escrito como texto y la carga continúa con las demás

#### Scenario: Subcategoría de otra categoría
- **WHEN** una fila indica la categoría `BEB` y la subcategoría `LAC-LEC`
- **THEN** la fila queda rechazada porque la subcategoría no pertenece a la categoría

#### Scenario: Fecha inexistente o con otro formato
- **WHEN** una fila trae `2026-02-30T10:00:00Z` o `15/03/2026 10:00` como fecha
- **THEN** la fila queda rechazada con el motivo fecha inválida

#### Scenario: Modificación anterior al alta
- **WHEN** el `UpdatedDate` de una fila es anterior a su `DateAdded`
- **THEN** la fila queda rechazada con ese motivo

#### Scenario: Descripción vacía
- **WHEN** una fila no trae descripción
- **THEN** la fila queda rechazada con el motivo descripción vacía

#### Scenario: Autor vacío o Id inválido
- **WHEN** una fila no trae el autor del alta o de la modificación, o su `Id` no es un número entero
- **THEN** la fila queda rechazada con el motivo correspondiente

#### Scenario: Valor que no cabe en el modelo
- **WHEN** una fila trae una descripción de más de 200 caracteres, una categoría de más de 20, una subcategoría de más de 30 o un autor de más de 100
- **THEN** la fila queda rechazada con el motivo de valor demasiado largo y la carga continúa con las demás

#### Scenario: Fila con columnas de más
- **WHEN** una fila tiene más de 9 columnas porque una coma no está entre comillas
- **THEN** la fila queda rechazada con el motivo número de columnas incorrecto y no se reconstruye

### Requirement: Normalización solo de lo seguro
El sistema SHALL aplicar únicamente estas correcciones: eliminar espacios al inicio y al final y escribir en mayúsculas los códigos de categoría y subcategoría. Cualquier otra corrección SHALL NOT aplicarse; en particular, un UPC mal formado no se completa ni se corrige.

#### Scenario: UPC con espacios
- **WHEN** una fila trae el UPC ` 863794026546 ` y es válida por lo demás
- **THEN** se carga con el UPC `863794026546` y queda marcada como normalizada

#### Scenario: Códigos en minúscula
- **WHEN** una fila trae categoría `lac` y subcategoría `lac-yog`
- **THEN** se carga con `LAC` y `LAC-YOG` y queda marcada como normalizada

#### Scenario: UPC de 11 dígitos
- **WHEN** una fila trae el UPC `10433218194`
- **THEN** la fila queda rechazada con el motivo UPC inválido y el UPC no se completa con un cero

### Requirement: Duplicados sin pérdida de información
El sistema SHALL cargar la primera fila de cada UPC y marcar las siguientes con el mismo UPC como duplicadas, indicando la línea de la fila original. Filas distintas con el mismo `Id` de origen y distinto UPC SHALL cargarse ambas.

#### Scenario: Fila repetida
- **WHEN** el CSV contiene dos veces la misma fila
- **THEN** se carga una vez y la repetida queda como duplicada con la línea de la original

#### Scenario: Mismo Id con otro producto
- **WHEN** dos filas comparten el `Id` 50 pero tienen UPC distintos
- **THEN** ambas se cargan como productos distintos

### Requirement: Carga idempotente
El sistema SHALL poder ejecutar la carga varias veces sin duplicar información y sin modificar los productos que ya existen en el catálogo.

#### Scenario: Segunda ejecución
- **WHEN** se ejecuta la carga por segunda vez con el mismo CSV
- **THEN** no se crean categorías, subcategorías, productos ni usuarios nuevos, las filas ya cargadas quedan como ya existentes y el resumen lo indica

#### Scenario: Producto editado después de la carga
- **WHEN** un producto fue modificado después de la primera carga y se vuelve a ejecutar la carga
- **THEN** el producto conserva sus valores modificados

### Requirement: Resumen de la carga
El sistema SHALL mostrar al terminar un resumen con las filas leídas, cargadas, normalizadas, rechazadas y duplicadas, las categorías, subcategorías, productos y usuarios creados, y la lista de filas rechazadas o duplicadas con su motivo.

#### Scenario: Carga del CSV entregado sobre una base vacía
- **WHEN** se carga `data/productos.csv` sobre una base de datos vacía
- **THEN** el resumen indica 120 filas leídas, 107 cargadas, 2 duplicadas y 11 rechazadas, y se crean 5 categorías, 17 subcategorías y 107 productos

### Requirement: Usuarios iniciales
El sistema SHALL crear al terminar la carga los usuarios `admin@prueba.local` con rol `admin` y `manager@prueba.local` con rol `manager`, con sus contraseñas guardadas únicamente como hash y leídas de la configuración.

#### Scenario: Usuarios creados
- **WHEN** termina la primera carga
- **THEN** existen ambos usuarios con su rol y su contraseña se guarda como hash, nunca en texto claro

#### Scenario: Usuarios ya existentes
- **WHEN** se ejecuta la carga y los usuarios ya existen
- **THEN** no se duplican ni se modifican

### Requirement: Fallos sin cargas parciales
El sistema SHALL terminar con un código de salida distinto de cero y un mensaje claro cuando falte el CSV, no tenga el encabezado esperado o la base de datos no esté disponible, y SHALL ejecutar la carga de forma atómica para no dejar datos a medias.

#### Scenario: CSV ausente
- **WHEN** se ejecuta la carga y el archivo CSV no existe
- **THEN** el comando termina con error y un mensaje que indica la ruta esperada, y no se modifica la base de datos

#### Scenario: Comillas sin cerrar
- **WHEN** el archivo tiene unas comillas que nunca se cierran
- **THEN** el comando termina con error y un mensaje claro, porque el resto del archivo ya no se puede interpretar, y no se modifica la base de datos

#### Scenario: Comilla dentro de un campo sin comillas
- **WHEN** una descripción incluye una comilla, como `Tubo 2" PVC`, sin estar entre comillas
- **THEN** la comilla se conserva como texto y las demás filas se cargan con normalidad

#### Scenario: Configuración de usuarios incompleta
- **WHEN** falta una variable `SEED_*` del `.env`
- **THEN** el comando termina con error antes de leer o modificar la base de datos

#### Scenario: Encabezado distinto
- **WHEN** se ejecuta la carga con un archivo cuyo encabezado no coincide con las nueve columnas esperadas
- **THEN** el comando termina con error y un mensaje que lista las columnas esperadas, y no se modifica la base de datos

#### Scenario: Filas rechazadas
- **WHEN** la carga termina con filas rechazadas o duplicadas
- **THEN** el comando termina con éxito, porque esas filas son un resultado esperado y no un fallo
