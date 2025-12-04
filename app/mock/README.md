# Building Data Structure

This directory contains the building data split into multiple files for better maintainability.

## File Structure

- **`building.ts`** - Main export that combines all data files
- **`building-info.json`** - Basic building information (id, name, address, location)
- **`indoor-map.json`** - GeoJSON FeatureCollection with indoor map features (floors, rooms, units) - **156 features**
- **`indoor-routes.json`** - GeoJSON FeatureCollection with navigation routes - **2 routes**
- **`pois.json`** - GeoJSON FeatureCollection with Points of Interest - **125 POIs**
- **`metadata.json`** - Additional metadata fields

## How to Add New Classrooms

To add new classrooms or POIs:

1. **For classroom polygons/rooms**: Edit `indoor-map.json`
   - Add a new feature to the `features` array
   - Set appropriate `properties` (name, feature_type, level_id, etc.)
   - Define the `geometry` (Polygon coordinates)

2. **For classroom POIs (points on map)**: Edit `pois.json`
   - Add a new feature to the `features` array
   - Set the Point coordinates in `geometry`
   - Set properties like id, name, type, floor

3. **For navigation routes**: Edit `indoor-routes.json`
   - Add LineString features for walkable paths

## Example: Adding a New Classroom

```json
// Add to indoor-map.json features array:
{
  "type": "Feature",
  "properties": {
    "name": "Aula 301",
    "feature_type": "unit",
    "level_id": 3,
    "show": "true"
  },
  "geometry": {
    "type": "Polygon",
    "coordinates": [
      [
        [-75.298123, 2.942345],
        [-75.298156, 2.942345],
        [-75.298156, 2.942389],
        [-75.298123, 2.942389],
        [-75.298123, 2.942345]
      ]
    ]
  }
}

// Add to pois.json features array:
{
  "type": "Feature",
  "geometry": {
    "coordinates": [-75.2981395, 2.9423670],
    "type": "Point"
  },
  "properties": {
    "id": 30001,
    "name": "Aula 301",
    "type": "classroom",
    "floor": 3
  }
}
```

## Note

The old `building.json` file is no longer used. All imports now use `~/mock/building` which pulls from the split files.

