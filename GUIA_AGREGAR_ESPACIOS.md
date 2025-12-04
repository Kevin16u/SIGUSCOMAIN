# Guía Completa: Agregar Espacios al Sistema de Planos

Esta guía te explica cómo agregar nuevos espacios (oficinas, salones, corredores, etc.) al sistema de planos de la Universidad Surcolombiana.

## Tabla de Contenidos
1. [Tipos de Espacios](#tipos-de-espacios)
2. [Agregar Oficina/Salón Completo](#agregar-oficinasalón-completo)
3. [Agregar Área Plana (Corredor/Escalera)](#agregar-área-plana-corredorescalera)
4. [Estructura del Archivo](#estructura-del-archivo)
5. [Ejemplos Prácticos](#ejemplos-prácticos)
6. [Consideraciones Importantes](#consideraciones-importantes)

## Tipos de Espacios

### 1. Oficinas/Salones (Espacios Funcionales)
- **POI**: Punto visible en el mapa con nombre
- **Estructura**: Polígono que define el área
- **Renderizado**: Altura 2.5 unidades, color diferenciado
- **Función**: Espacios de trabajo, estudio, reunión

### 2. Áreas Planas (Corredores/Escaleras)
- **Solo Estructura**: Polígono sin POI
- **Renderizado**: Altura 0.2 unidades, color gris
- **Función**: Circulación, conexión entre espacios

## Agregar Oficina/Salón Completo

### Paso 1: Agregar el POI (Punto de Interés)

**Ubicación**: Sección `"pois.features"` en `building.json`

```json
{
  "type": "Feature",
  "geometry": {
    "coordinates": [-75.299150000000000, 2.942011944444440],
    "type": "Point"
  },
  "properties": {
    "id": 23,
    "name": "Oficina 4",
    "type": "office",
    "floor": 1
  }
}
```

**Propiedades del POI:**
- `id`: Número único (incremental)
- `name`: Nombre visible en el mapa
- `type`: Tipo de espacio (ver tabla de tipos)
- `floor`: Número del piso
- `coordinates`: Punto medio del espacio [longitud, latitud]

### Paso 2: Agregar la Estructura (Polígono)

**Ubicación**: Sección `"indoor_map.features"` en `building.json`

```json
{
  "type": "Feature",
  "geometry": {
    "type": "Polygon",
    "coordinates": [
      [
        [-75.299128888888900, 2.942037777777780],
        [-75.299129166666700, 2.942010833333330],
        [-75.299119166666700, 2.942010000000000],
        [-75.299119722222200, 2.941990277777780],
        [-75.299130833333300, 2.941990833333330],
        [-75.299171388888900, 2.941991111111110],
        [-75.299170555555500, 2.942038888888890],
        [-75.299128888888900, 2.942037777777780]
      ]
    ]
  },
  "properties": {
    "name": "Oficina 4",
    "type": "unit",
    "floor": 1,
    "show": "true"
  },
  "id": 23
}
```

**Propiedades de la Estructura:**
- `id`: ID único que conecta con el POI (debe ser el mismo número)
- `name`: Nombre descriptivo del espacio
- `type`: `"unit"` para oficinas/salones
- `floor`: Mismo número que el POI
- `show`: `"true"` para mostrar en el mapa
- `coordinates`: Array de coordenadas del polígono

## Agregar Área Plana (Corredor/Escalera)

**Solo se agrega la estructura**, no se necesita POI.

**Ubicación**: Sección `"indoor_map.features"` en `building.json`

```json
{
  "type": "Feature",
  "geometry": {
    "type": "Polygon",
    "coordinates": [
      [
        [-75.299128888888900, 2.942037777777780],
        [-75.299129166666700, 2.942010833333330],
        [-75.299119166666700, 2.942010000000000],
        [-75.299119722222200, 2.941990277777780],
        [-75.299130833333300, 2.941990833333330],
        [-75.299171388888900, 2.941991111111110],
        [-75.299170555555500, 2.942038888888890],
        [-75.299128888888900, 2.942037777777780]
      ]
    ]
  },
  "properties": {
    "name": "Corredor Principal",
    "type": "corridor",
    "floor": 1,
    "show": "true"
  }
}
```

**Propiedades del Corredor:**
- `name`: Nombre descriptivo del corredor
- `type`: `"corridor"` para áreas de circulación
- `floor`: Número del piso
- `show`: `"true"` para mostrar en el mapa

## Estructura del Archivo

```
building.json
├── indoor_map
│   └── features[]          ← Aquí van las estructuras (polígonos)
│       ├── Oficinas/Salones (type: "unit")
│       └── Corredores (type: "corridor")
├── pois
│   └── features[]          ← Aquí van los POIs (puntos)
│       └── Solo para oficinas/salones
└── indoor_routes
    └── features[]          ← Rutas de navegación
```

## Ejemplos Prácticos

### Ejemplo 1: Laboratorio de Computación

**POI:**
```json
{
  "type": "Feature",
  "geometry": {
    "coordinates": [-75.299200000000000, 2.942000000000000],
    "type": "Point"
  },
  "properties": {
    "id": 24,
    "name": "Lab. Computación",
    "type": "laboratory",
    "floor": 2
  }
}
```

**Estructura:**
```json
{
  "type": "Feature",
  "geometry": {
    "type": "Polygon",
    "coordinates": [
      [
        [-75.299180000000000, 2.942020000000000],
        [-75.299220000000000, 2.942020000000000],
        [-75.299220000000000, 1.941980000000000],
        [-75.299180000000000, 1.941980000000000],
        [-75.299180000000000, 2.942020000000000]
      ]
    ]
  },
  "properties": {
    "name": "Lab. Computación",
    "type": "unit",
    "floor": 2,
    "show": "true"
  },
  "id": 24
}
```

### Ejemplo 2: Escalera de Conexión

**Solo Estructura:**
```json
{
  "type": "Feature",
  "geometry": {
    "type": "Polygon",
    "coordinates": [
      [
        [-75.299100000000000, 2.942100000000000],
        [-75.299120000000000, 2.942100000000000],
        [-75.299120000000000, 2.942080000000000],
        [-75.299100000000000, 2.942080000000000],
        [-75.299100000000000, 2.942100000000000]
      ]
    ]
  },
  "properties": {
    "name": "Escalera Principal",
    "type": "corridor",
    "floor": 1,
    "show": "true"
  }
}
```

## Tipos de Espacios Disponibles

### Para POIs (type en properties):
| Tipo | Descripción | Uso |
|------|-------------|-----|
| `"office"` | Oficinas administrativas | Oficinas de profesores, administración |
| `"classroom"` | Salones de clase | Aulas, salones de conferencia |
| `"library"` | Biblioteca | Áreas de estudio, biblioteca |
| `"laboratory"` | Laboratorios | Labs de computación, ciencias |
| `"administrative"` | Área administrativa | Secretarías, decanaturas |
| `"auditorium"` | Auditorios | Salones grandes, auditorios |
| `""` | Sin tipo específico | Espacios generales |

### Para Estructuras (type en properties):
| Tipo | Descripción | Renderizado |
|------|-------------|-------------|
| `"unit"` | Oficinas, salones | Altura: 2.5 unidades |
| `"corridor"` | Corredores, escaleras | Altura: 0.2 unidades |
| `""` | Pisos completos | Sin extrusión |

## Consideraciones Importantes

### 1. Coordenadas
- **Formato**: [longitud, latitud] (longitud primero)
- **Precisión**: Usar la máxima precisión disponible
- **Polígono cerrado**: El primer y último punto deben ser iguales
- **Orden**: Coordenadas en sentido horario o antihorario

### 2. Nombres
- **ID**: El ID del POI debe coincidir con el ID de la estructura
- **Nombres**: Pueden ser diferentes, pero recomendable que sean similares
- **Caracteres**: Evitar caracteres especiales
- **Longitud**: Nombres descriptivos pero no muy largos

### 3. IDs
- **Únicos**: Cada POI debe tener un ID diferente
- **Incremental**: Usar números secuenciales
- **Rango**: Verificar que no exista el ID antes de agregar
- **Coincidencia**: El ID del POI debe ser igual al ID de la estructura

### 4. Pisos
- **Consistencia**: POI y estructura deben tener el mismo piso
- **Numeración**: Usar números enteros (1, 2, 3, etc.)

### 5. Validación
- **JSON válido**: Verificar sintaxis antes de guardar
- **Coordenadas**: Asegurar que las coordenadas formen un polígono válido
- **Referencias**: Verificar que los IDs coincidan entre POI y estructura

## Proceso de Agregado

### Para Oficina/Salón:
1. ✅ Calcular punto medio de las coordenadas
2. ✅ Agregar POI en `pois.features` con ID único
3. ✅ Agregar estructura en `indoor_map.features` con el mismo ID
4. ✅ Verificar que el POI esté dentro del polígono
5. ✅ Validar JSON

### Para Corredor/Escalera:
1. ✅ Agregar solo estructura en `indoor_map.features`
2. ✅ Usar `type: "corridor"`
3. ✅ Validar JSON

## Herramientas Útiles

### Para calcular punto medio:
```javascript
// Ejemplo en JavaScript
const coordinates = [
  [-75.299128888888900, 2.942037777777780],
  [-75.299129166666700, 2.942010833333330],
  // ... más coordenadas
];

const centerLng = coordinates.reduce((sum, coord) => sum + coord[0], 0) / coordinates.length;
const centerLat = coordinates.reduce((sum, coord) => sum + coord[1], 0) / coordinates.length;

console.log(`Punto medio: [${centerLng}, ${centerLat}]`);
```

### Para validar JSON:
- Usar un editor con validación JSON
- Verificar sintaxis antes de guardar
- Probar en la aplicación después de agregar

---

**Nota**: Siempre hacer una copia de seguridad del archivo `building.json` antes de realizar modificaciones.
