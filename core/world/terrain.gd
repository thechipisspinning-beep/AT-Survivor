class_name Terrain
extends RefCounted
## Tipi di terreno della griglia logica. I valori numerici finiscono nei salvataggi:
## non cambiarli, aggiungere solo in coda.

enum Type { GRASS = 0, DRY_GRASS = 1, SOIL = 2, ROCK = 3, SAND = 4, WATER = 5, CONCRETE = 6, SHALLOW_WATER = 7 }

## ID stringa stabili (file di mappa, salvataggi leggibili).
const IDS: Dictionary = {
	"grass": Type.GRASS, "dry_grass": Type.DRY_GRASS, "soil": Type.SOIL, "rock": Type.ROCK,
	"sand": Type.SAND, "water": Type.WATER, "concrete": Type.CONCRETE, "shallow_water": Type.SHALLOW_WATER,
}


static func from_id(id: String) -> int:
	return int(IDS.get(id, -1))


static func is_walkable(type: int) -> bool:
	return type != Type.WATER


static func is_water(type: int) -> bool:
	return type == Type.WATER or type == Type.SHALLOW_WATER


static func color(type: int) -> Color:
	match type:
		Type.GRASS: return Palette.GRASS
		Type.DRY_GRASS: return Palette.GRASS_DRY
		Type.SOIL: return Palette.SOIL
		Type.ROCK: return Palette.ROCK
		Type.SAND: return Palette.SAND
		Type.WATER: return Palette.WATER
		Type.SHALLOW_WATER: return Palette.WATER_SHALLOW
		Type.CONCRETE: return Palette.CONCRETE
	return Palette.GRASS
