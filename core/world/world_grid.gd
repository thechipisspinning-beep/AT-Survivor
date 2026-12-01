class_name WorldGrid
extends RefCounted
## Griglia logica del mondo, divisa in chunk quadrati.
##
## Ogni cella memorizza tipo di terreno e livello di altezza. I dati di ogni chunk
## stanno in array compatti (`PackedByteArray`), pronti per la generazione
## procedurale per chunk (M15) e per salvataggi efficienti.

const CELL_SIZE: float = 2.0
const CHUNK_SIZE: int = 32
## Altezza in metri di un livello di terreno.
const LEVEL_HEIGHT: float = 0.6
const MAX_LEVEL: int = 7

## Dimensione del mondo in celle.
var size: Vector2i
## Vector2i (coordinate del chunk) -> Chunk. I Packed*Array sono valori (copia in
## scrittura): stanno dentro un oggetto così le modifiche avvengono sul posto.
var _chunks: Dictionary = {}


class Chunk:
	var terrain: PackedByteArray = PackedByteArray()
	var height: PackedByteArray = PackedByteArray()

	func _init(fill_terrain: int) -> void:
		terrain.resize(CHUNK_SIZE * CHUNK_SIZE)
		terrain.fill(fill_terrain)
		height.resize(CHUNK_SIZE * CHUNK_SIZE)


func _init(size_in_cells: Vector2i, fill_terrain: int = Terrain.Type.GRASS) -> void:
	assert(size_in_cells.x > 0 and size_in_cells.y > 0)
	size = size_in_cells
	for cy: int in chunk_count().y:
		for cx: int in chunk_count().x:
			_chunks[Vector2i(cx, cy)] = Chunk.new(fill_terrain)


func chunk_count() -> Vector2i:
	return Vector2i(ceili(float(size.x) / CHUNK_SIZE), ceili(float(size.y) / CHUNK_SIZE))


func chunk_coords() -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	for cy: int in chunk_count().y:
		for cx: int in chunk_count().x:
			out.append(Vector2i(cx, cy))
	return out


func is_inside(cell: Vector2i) -> bool:
	return cell.x >= 0 and cell.y >= 0 and cell.x < size.x and cell.y < size.y


static func chunk_of(cell: Vector2i) -> Vector2i:
	return Vector2i(floori(float(cell.x) / CHUNK_SIZE), floori(float(cell.y) / CHUNK_SIZE))


static func _local_index(cell: Vector2i) -> int:
	return posmod(cell.y, CHUNK_SIZE) * CHUNK_SIZE + posmod(cell.x, CHUNK_SIZE)


## Cella che contiene il punto (x, z) del mondo 3D.
static func world_to_cell(world_pos: Vector3) -> Vector2i:
	return Vector2i(floori(world_pos.x / CELL_SIZE), floori(world_pos.z / CELL_SIZE))


## Centro della cella nel mondo 3D, all'altezza del terreno.
func cell_to_world(cell: Vector2i) -> Vector3:
	return Vector3((cell.x + 0.5) * CELL_SIZE, surface_height(cell), (cell.y + 0.5) * CELL_SIZE)


## Dimensione del mondo in metri (x, z).
func world_extent() -> Vector2:
	return Vector2(size) * CELL_SIZE


func get_terrain(cell: Vector2i) -> int:
	if not is_inside(cell):
		return -1
	return (_chunks[chunk_of(cell)] as Chunk).terrain[_local_index(cell)]


func set_terrain(cell: Vector2i, type: int) -> void:
	if is_inside(cell):
		(_chunks[chunk_of(cell)] as Chunk).terrain[_local_index(cell)] = type


func get_level(cell: Vector2i) -> int:
	if not is_inside(cell):
		return 0
	return (_chunks[chunk_of(cell)] as Chunk).height[_local_index(cell)]


func set_level(cell: Vector2i, level: int) -> void:
	if is_inside(cell):
		(_chunks[chunk_of(cell)] as Chunk).height[_local_index(cell)] = clampi(level, 0, MAX_LEVEL)


## Altezza in metri della superficie della cella (l'acqua è leggermente incassata).
func surface_height(cell: Vector2i) -> float:
	var base: float = get_level(cell) * LEVEL_HEIGHT
	var t: int = get_terrain(cell)
	if t == Terrain.Type.WATER:
		return base - 0.5
	if t == Terrain.Type.SHALLOW_WATER:
		return base - 0.2
	return base


func is_walkable(cell: Vector2i) -> bool:
	return is_inside(cell) and Terrain.is_walkable(get_terrain(cell))


func count_terrain(type: int) -> int:
	var n: int = 0
	for y: int in size.y:
		for x: int in size.x:
			if get_terrain(Vector2i(x, y)) == type:
				n += 1
	return n


func to_dict() -> Dictionary:
	var chunks: Dictionary = {}
	for c: Vector2i in chunk_coords():
		var chunk: Chunk = _chunks[c] as Chunk
		chunks["%d,%d" % [c.x, c.y]] = {
			"terrain": Marshalls.raw_to_base64(chunk.terrain),
			"height": Marshalls.raw_to_base64(chunk.height),
		}
	return {"size": [size.x, size.y], "chunk_size": CHUNK_SIZE, "chunks": chunks}


static func from_dict(data: Dictionary) -> WorldGrid:
	var s: Array = data.get("size", [1, 1]) as Array
	var grid: WorldGrid = WorldGrid.new(Vector2i(int(s[0]), int(s[1])))
	var chunks: Dictionary = data.get("chunks", {}) as Dictionary
	for c: Vector2i in grid.chunk_coords():
		var key: String = "%d,%d" % [c.x, c.y]
		if not chunks.has(key):
			continue
		var entry: Dictionary = chunks[key] as Dictionary
		var t: PackedByteArray = Marshalls.base64_to_raw(str(entry.get("terrain", "")))
		var h: PackedByteArray = Marshalls.base64_to_raw(str(entry.get("height", "")))
		var chunk: Chunk = grid._chunks[c] as Chunk
		if t.size() == CHUNK_SIZE * CHUNK_SIZE:
			chunk.terrain = t
		if h.size() == CHUNK_SIZE * CHUNK_SIZE:
			chunk.height = h
	return grid
