extends TestCase


func _tri_count(mesh: ArrayMesh) -> int:
	return mesh.surface_get_array_len(0) / 3


func test_flat_chunk_has_tops_and_world_edge_skirts() -> void:
	var g: WorldGrid = WorldGrid.new(Vector2i(32, 32))
	var mesh: ArrayMesh = TerrainMeshBuilder.build_chunk(g, Vector2i.ZERO)
	# 1024 facce superiori (2 triangoli) + 128 pareti sul bordo del mondo (2 triangoli).
	assert_eq(_tri_count(mesh), 1024 * 2 + 128 * 2)


func test_raised_cell_adds_four_walls() -> void:
	var g: WorldGrid = WorldGrid.new(Vector2i(32, 32))
	var base: int = _tri_count(TerrainMeshBuilder.build_chunk(g, Vector2i.ZERO))
	g.set_level(Vector2i(10, 10), 2)
	assert_eq(_tri_count(TerrainMeshBuilder.build_chunk(g, Vector2i.ZERO)), base + 4 * 2)


func test_top_faces_point_up() -> void:
	var g: WorldGrid = WorldGrid.new(Vector2i(32, 32))
	var arrays: Array = TerrainMeshBuilder.build_chunk(g, Vector2i.ZERO).surface_get_arrays(0)
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
	var up: int = 0
	for i: int in verts.size():
		if is_zero_approx(verts[i].y) and normals[i].y > 0.99:
			up += 1
	assert_eq(up, 1024 * 6, "tutte le facce superiori sono visibili dall'alto")


func test_chunk_mesh_stays_in_its_chunk() -> void:
	var g: WorldGrid = WorldGrid.new(Vector2i(64, 64))
	var aabb: AABB = TerrainMeshBuilder.build_chunk(g, Vector2i(1, 0)).get_aabb()
	var chunk_m: float = WorldGrid.CHUNK_SIZE * WorldGrid.CELL_SIZE
	assert_almost_eq(aabb.position.x, chunk_m)
	assert_almost_eq(aabb.end.x, chunk_m * 2.0)
	assert_almost_eq(aabb.position.z, 0.0)
