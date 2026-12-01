class_name MapLoader
extends RefCounted
## Costruisce una mappa fatta a mano da una descrizione JSON (`data/maps/*.json`).
##
## La mappa è descritta da forme applicate in ordine (base, rettangoli, cerchi,
## percorsi) e da aree di elementi (alberi, rocce…) distribuiti in modo
## deterministico con il seme dato. Così la zona iniziale si modifica a mano in un
## file leggibile, senza editor.
##
## Forme: {"shape": "rect", "rect": [x, y, w, h]} · {"shape": "circle", "center": [x, y], "radius": r}
##        {"shape": "path", "points": [[x, y], ...], "width": w}
## Ogni forma può avere "terrain" (ID di Terrain), "level" (altezza assoluta) o "raise" (relativa).

const KNOWN_KINDS: PackedStringArray = ["tree", "pine", "bush", "rock", "ruin_wall", "rubble", "wreck"]

var errors: PackedStringArray = PackedStringArray()


static func load_file(path: String, seed_value: int) -> MapData:
	var loader: MapLoader = MapLoader.new()
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not parsed is Dictionary:
		push_error("Mappa non leggibile: " + path)
		return null
	var map: MapData = loader.build(parsed as Dictionary, seed_value)
	for e: String in loader.errors:
		push_error("%s: %s" % [path, e])
	return map


func build(desc: Dictionary, seed_value: int) -> MapData:
	errors.clear()
	var map: MapData = MapData.new()
	map.id = str(desc.get("id", ""))
	var size_arr: Array = desc.get("size", [32, 32]) as Array
	var base: Dictionary = desc.get("base", {}) as Dictionary
	var base_terrain: int = Terrain.from_id(str(base.get("terrain", "grass")))
	map.grid = WorldGrid.new(Vector2i(int(size_arr[0]), int(size_arr[1])), maxi(base_terrain, 0))
	var base_level: int = int(base.get("level", 0))
	for y: int in map.grid.size.y:
		for x: int in map.grid.size.x:
			map.grid.set_level(Vector2i(x, y), base_level)

	for shape: Variant in desc.get("shapes", []) as Array:
		_apply_shape(map.grid, shape as Dictionary)

	var spawn: Array = desc.get("spawn", [0, 0]) as Array
	map.spawn_cell = Vector2i(int(spawn[0]), int(spawn[1]))
	if not map.grid.is_walkable(map.spawn_cell):
		errors.append("il punto di partenza non è percorribile")

	var rng: DeterministicRng = DeterministicRng.new(seed_value).fork("props:" + map.id)
	var occupied: Dictionary = {}
	for p: Variant in desc.get("props", []) as Array:
		_place_explicit(map, p as Dictionary, occupied)
	for area: Variant in desc.get("prop_areas", []) as Array:
		_scatter(map, area as Dictionary, rng, occupied)
	return map


func _apply_shape(grid: WorldGrid, shape: Dictionary) -> void:
	var terrain: int = -1
	if shape.has("terrain"):
		terrain = Terrain.from_id(str(shape["terrain"]))
		if terrain < 0:
			errors.append("terreno sconosciuto: %s" % shape["terrain"])
			return
	for cell: Vector2i in cells_of_shape(grid, shape):
		if terrain >= 0:
			grid.set_terrain(cell, terrain)
		if shape.has("level"):
			grid.set_level(cell, int(shape["level"]))
		elif shape.has("raise"):
			grid.set_level(cell, grid.get_level(cell) + int(shape["raise"]))


## Celle (dentro il mondo) coperte da una forma.
func cells_of_shape(grid: WorldGrid, shape: Dictionary) -> Array[Vector2i]:
	var out: Array[Vector2i] = []
	match str(shape.get("shape", "")):
		"all":
			for y: int in grid.size.y:
				for x: int in grid.size.x:
					out.append(Vector2i(x, y))
		"rect":
			var r: Array = shape.get("rect", [0, 0, 0, 0]) as Array
			for y: int in range(int(r[1]), int(r[1]) + int(r[3])):
				for x: int in range(int(r[0]), int(r[0]) + int(r[2])):
					if grid.is_inside(Vector2i(x, y)):
						out.append(Vector2i(x, y))
		"circle":
			var c: Array = shape.get("center", [0, 0]) as Array
			var center: Vector2 = Vector2(float(c[0]), float(c[1]))
			var radius: float = float(shape.get("radius", 0.0))
			for y: int in range(floori(center.y - radius), ceili(center.y + radius) + 1):
				for x: int in range(floori(center.x - radius), ceili(center.x + radius) + 1):
					if grid.is_inside(Vector2i(x, y)) and Vector2(x, y).distance_to(center) <= radius:
						out.append(Vector2i(x, y))
		"path":
			var pts: Array = shape.get("points", []) as Array
			var half: float = float(shape.get("width", 1.0)) * 0.5
			var seen: Dictionary = {}
			for i: int in range(pts.size() - 1):
				var a: Vector2 = Vector2(float((pts[i] as Array)[0]), float((pts[i] as Array)[1]))
				var b: Vector2 = Vector2(float((pts[i + 1] as Array)[0]), float((pts[i + 1] as Array)[1]))
				for y: int in range(floori(minf(a.y, b.y) - half), ceili(maxf(a.y, b.y) + half) + 1):
					for x: int in range(floori(minf(a.x, b.x) - half), ceili(maxf(a.x, b.x) + half) + 1):
						var cell: Vector2i = Vector2i(x, y)
						if seen.has(cell) or not grid.is_inside(cell):
							continue
						var p: Vector2 = Vector2(x, y)
						if p.distance_to(Geometry2D.get_closest_point_to_segment(p, a, b)) <= half:
							seen[cell] = true
							out.append(cell)
		_:
			errors.append("forma sconosciuta: %s" % shape.get("shape", ""))
	return out


func _place_explicit(map: MapData, p: Dictionary, occupied: Dictionary) -> void:
	var kind: String = str(p.get("kind", ""))
	var c: Array = p.get("cell", [0, 0]) as Array
	var cell: Vector2i = Vector2i(int(c[0]), int(c[1]))
	if not KNOWN_KINDS.has(kind):
		errors.append("elemento sconosciuto: " + kind)
		return
	if not map.grid.is_walkable(cell) or occupied.has(cell):
		errors.append("elemento %s in posizione non valida %s" % [kind, cell])
		return
	occupied[cell] = true
	map.props.append({"kind": kind, "cell": cell, "rotation": deg_to_rad(float(p.get("rotation", 0.0))), "scale": float(p.get("scale", 1.0))})


func _scatter(map: MapData, area: Dictionary, rng: DeterministicRng, occupied: Dictionary) -> void:
	var kinds: Array = area.get("kinds", []) as Array
	var density: float = float(area.get("density", 0.0))
	var allowed: Dictionary = {}
	for t: Variant in area.get("on", ["grass"]) as Array:
		allowed[Terrain.from_id(str(t))] = true
	var keep_clear: float = float(area.get("keep_clear_of_spawn", 6.0))
	for kind: Variant in kinds:
		if not KNOWN_KINDS.has(str(kind)):
			errors.append("elemento sconosciuto: %s" % kind)
			return
	if kinds.is_empty():
		return
	for cell: Vector2i in cells_of_shape(map.grid, area.get("area", {}) as Dictionary):
		# Un'estrazione per cella, sempre nello stesso ordine: risultato deterministico.
		var roll: float = rng.randf()
		var kind_roll: int = rng.randi_range(0, kinds.size() - 1)
		var rot: float = rng.randf_range(0.0, TAU)
		var scale: float = rng.randf_range(0.8, 1.25)
		if roll >= density or occupied.has(cell):
			continue
		if not allowed.has(map.grid.get_terrain(cell)):
			continue
		if Vector2(cell).distance_to(Vector2(map.spawn_cell)) < keep_clear:
			continue
		occupied[cell] = true
		map.props.append({"kind": str(kinds[kind_roll]), "cell": cell, "rotation": rot, "scale": scale})
