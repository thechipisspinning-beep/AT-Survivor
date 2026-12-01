extends TestCase


func test_every_known_kind_has_a_mesh_with_palette_materials() -> void:
	for kind: String in MapLoader.KNOWN_KINDS:
		var mesh: ArrayMesh = PropMeshes.get_mesh(kind)
		assert_gt(mesh.get_surface_count(), 0, kind)
		for s: int in mesh.get_surface_count():
			assert_true(mesh.surface_get_material(s) is StandardMaterial3D, "%s superficie %d senza materiale" % [kind, s])
		assert_lt(mesh.get_aabb().size.y, 5.0, kind + " troppo alto")


func test_meshes_and_materials_are_shared() -> void:
	assert_true(PropMeshes.get_mesh("tree") == PropMeshes.get_mesh("tree"))
	assert_true(Materials.get_material(Palette.LEAF) == Materials.get_material(Palette.LEAF))


func test_prop_normals_are_flat() -> void:
	# Ogni triangolo ha la stessa normale sui tre vertici (ombreggiatura piatta).
	var arrays: Array = PropMeshes.get_mesh("rock").surface_get_arrays(0)
	var normals: PackedVector3Array = arrays[Mesh.ARRAY_NORMAL]
	assert_eq(arrays[Mesh.ARRAY_INDEX], null, "mesh non indicizzata")
	for t: int in range(0, normals.size(), 3):
		assert_true(normals[t].is_equal_approx(normals[t + 1]) and normals[t].is_equal_approx(normals[t + 2]), "triangolo %d" % (t / 3))
