# Spec Delta

## Purpose

Define la estructura del catálogo de productos (categorías, subcategorías y productos) y las reglas de integridad que la base de datos garantiza, para que el catálogo sea consultable y consistente.

## ADDED Requirements

### Requirement: Jerarquía del catálogo
El sistema SHALL organizar el catálogo en tres niveles: una categoría tiene muchas subcategorías, una subcategoría pertenece a una sola categoría y tiene muchos productos, y un producto pertenece a una sola subcategoría.

#### Scenario: Consultar las subcategorías de una categoría
- **WHEN** se consulta una categoría
- **THEN** se pueden conocer todas sus subcategorías

#### Scenario: Consultar productos y categoría desde una subcategoría
- **WHEN** se consulta una subcategoría
- **THEN** se pueden conocer todos sus productos y la categoría a la que pertenece

#### Scenario: Clasificación de un producto
- **WHEN** se revisa la clasificación de un producto
- **THEN** pertenece a una sola subcategoría

### Requirement: Códigos de clasificación únicos
El sistema SHALL identificar cada categoría por un código único y cada subcategoría por un código único en todo el catálogo, asociado a exactamente una categoría existente.

#### Scenario: Subcategoría sin categoría
- **WHEN** se intenta registrar una subcategoría cuya categoría no existe
- **THEN** la base de datos rechaza el registro

#### Scenario: Código de subcategoría repetido
- **WHEN** se intenta registrar una subcategoría con un código que ya existe
- **THEN** la base de datos rechaza el registro

### Requirement: Código UPC de 12 dígitos
El sistema SHALL guardar el `upcCode` como texto de exactamente 12 dígitos numéricos, único en todo el catálogo, conservando los ceros a la izquierda.

#### Scenario: UPC con cero inicial
- **WHEN** se guarda un producto con el UPC `010433218194`
- **THEN** el valor almacenado conserva el cero inicial y mantiene 12 dígitos

#### Scenario: UPC repetido
- **WHEN** se intenta guardar un producto con un UPC que ya existe
- **THEN** la base de datos rechaza el registro

#### Scenario: UPC con formato inválido
- **WHEN** se intenta guardar un producto con un UPC que no tiene 12 dígitos numéricos
- **THEN** la base de datos rechaza el registro

### Requirement: Integridad referencial de productos
El sistema SHALL impedir, a nivel de base de datos, que exista un producto sin subcategoría o con una subcategoría inexistente.

#### Scenario: Producto con subcategoría inexistente
- **WHEN** se intenta guardar un producto cuya subcategoría no existe
- **THEN** la base de datos rechaza el registro

### Requirement: Auditoría del producto
El sistema SHALL conservar en cada producto la fecha de alta, la fecha de última modificación, el usuario que lo dio de alta y el que lo modificó por última vez, con las fechas en UTC.

#### Scenario: Fechas de un producto cargado
- **WHEN** se consulta un producto cargado desde el CSV
- **THEN** conserva las fechas y los usuarios de auditoría de su fila de origen, con las fechas en UTC

### Requirement: Modelo reproducible
El sistema SHALL crear el modelo de datos mediante migraciones versionadas, ejecutables con un solo comando documentado.

#### Scenario: Base de datos vacía
- **WHEN** se ejecuta el comando de migraciones sobre una base de datos vacía
- **THEN** quedan creadas todas las tablas y restricciones del catálogo

#### Scenario: Migraciones ya aplicadas
- **WHEN** se ejecuta de nuevo el comando de migraciones
- **THEN** no se modifica la base de datos
