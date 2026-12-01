extends TestCase

const START_ZONE: String = "res://data/maps/start_zone.json"


func test_start_zone_loads_without_errors() -> void:
	var loader: MapLoader = MapLoader.new()
	var desc: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(START_ZONE)) as Dictionary
	var map: MapData = loader.build(desc, 1)
	assert_eq(loader.errors, PackedStringArray(), "errori della mappa")
	assert_eq(map.grid.size, Vector2i(96, 96))
	assert_eq(map.grid.chunk_coords().size(), 9)
	assert_true(map.grid.is_walkable(map.spawn_cell))


func test_start_zone_has_designed_features() -> void:
	var map: MapData = MapLoader.load_file(START_ZONE, 1)
	assert_gt(map.grid.count_terrain(Terrain.Type.WATER), 200, "fiume e laghetto")
	assert_gt(map.grid.count_terrain(Terrain.Type.CONCRETE), 100, "rovine e strade")
	assert_gt(map.grid.count_terrain(Terrain.Type.SOIL), 60, "vecchi campi")
	assert_eq(map.grid.get_level(Vector2i(14, 12)), 4, "cima della collina")
	assert_eq(map.grid.get_level(Vector2i(70, 14)), 0, "letto del fiume")
	assert_gt(map.props_of_kind("pine").size(), 50, "bosco di pini")
	assert_eq(map.props_of_kind("wreck").size(), 3)


func test_props_never_on_water_or_overlapping_or_near_spawn() -> void:
	var map: MapData = MapLoader.load_file(START_ZONE, 99)
	var seen: Dictionary = {}
	for p: Dictionary in map.props:
		var cell: Vector2i = p["cell"]
		assert_false(seen.has(cell), "due elementi nella cella %s" % cell)
		seen[cell] = true
		assert_true(map.grid.is_walkable(cell), "elemento in acqua a %s" % cell)
		assert_true(Vector2(cell).distance_to(Vector2(map.spawn_cell)) >= 6.0, "elemento troppo vicino al punto di partenza")


func test_same_seed_same_map_different_seed_different_props() -> void:
	var a: MapData = MapLoader.load_file(START_ZONE, 5)
	var b: MapData = MapLoader.load_file(START_ZONE, 5)
	var c: MapData = MapLoader.load_file(START_ZONE, 6)
	assert_eq(a.props, b.props)
	assert_eq(a.grid.to_dict(), b.grid.to_dict())
	assert_true(a.props != c.props)
	assert_eq(a.grid.to_dict(), c.grid.to_dict(), "il terreno fatto a mano non dipende dal seme")


func test_invalid_descriptions_report_errors() -> void:
	var loader: MapLoader = MapLoader.new()
	loader.build({
		"size": [8, 8],
		"shapes": [{"shape": "rect", "rect": [0, 0, 2, 2], "terrain": "lava"}, {"shape": "hexagon"}],
		"spawn": [0, 0],
		"props": [{"kind": "dragon", "cell": [3, 3]}],
	}, 1)
	assert_eq(loader.errors.size(), 3)


func test_path_shape_has_expected_width() -> void:
	var loader: MapLoader = MapLoader.new()
	var grid: WorldGrid = WorldGrid.new(Vector2i(20, 20))
	var cells: Array[Vector2i] = loader.cells_of_shape(grid, {"shape": "path", "points": [[2, 10], [17, 10]], "width": 3})
	assert_true(cells.has(Vector2i(10, 9)) and cells.has(Vector2i(10, 10)) and cells.has(Vector2i(10, 11)))
	assert_false(cells.has(Vector2i(10, 12)))
	assert_false(cells.has(Vector2i(10, 8)))
