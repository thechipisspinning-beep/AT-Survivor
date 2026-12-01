extends TestCase


func test_chunks_cover_world() -> void:
	var g: WorldGrid = WorldGrid.new(Vector2i(70, 40))
	assert_eq(g.chunk_count(), Vector2i(3, 2))
	assert_eq(g.chunk_coords().size(), 6)


func test_cell_world_conversions() -> void:
	var g: WorldGrid = WorldGrid.new(Vector2i(64, 64))
	var cell: Vector2i = Vector2i(10, 33)
	assert_eq(WorldGrid.world_to_cell(g.cell_to_world(cell)), cell)
	assert_eq(WorldGrid.chunk_of(Vector2i(31, 32)), Vector2i(0, 1))
	assert_eq(WorldGrid.world_to_cell(Vector3(-0.1, 0, 0)), Vector2i(-1, 0))


func test_set_and_get_across_chunks() -> void:
	var g: WorldGrid = WorldGrid.new(Vector2i(64, 64))
	g.set_terrain(Vector2i(40, 5), Terrain.Type.WATER)
	g.set_level(Vector2i(40, 5), 3)
	assert_eq(g.get_terrain(Vector2i(40, 5)), Terrain.Type.WATER)
	assert_eq(g.get_terrain(Vector2i(8, 5)), Terrain.Type.GRASS, "stessa posizione locale in un altro chunk")
	assert_eq(g.get_level(Vector2i(40, 5)), 3)
	assert_false(g.is_walkable(Vector2i(40, 5)))
	assert_eq(g.get_terrain(Vector2i(-1, 0)), -1)
	assert_false(g.is_walkable(Vector2i(64, 0)))


func test_levels_are_clamped() -> void:
	var g: WorldGrid = WorldGrid.new(Vector2i(8, 8))
	g.set_level(Vector2i(1, 1), 99)
	assert_eq(g.get_level(Vector2i(1, 1)), WorldGrid.MAX_LEVEL)
	g.set_level(Vector2i(1, 1), -3)
	assert_eq(g.get_level(Vector2i(1, 1)), 0)


func test_round_trip() -> void:
	var g: WorldGrid = WorldGrid.new(Vector2i(40, 33))
	g.set_terrain(Vector2i(39, 32), Terrain.Type.ROCK)
	g.set_level(Vector2i(39, 32), 2)
	var copy: WorldGrid = WorldGrid.from_dict(JSON.parse_string(JSON.stringify(g.to_dict())) as Dictionary)
	assert_eq(copy.size, g.size)
	assert_eq(copy.get_terrain(Vector2i(39, 32)), Terrain.Type.ROCK)
	assert_eq(copy.get_level(Vector2i(39, 32)), 2)
	assert_eq(copy.to_dict(), g.to_dict())
