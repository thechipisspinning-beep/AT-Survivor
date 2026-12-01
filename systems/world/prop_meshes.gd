class_name PropMeshes
extends RefCounted
## Mesh low-poly degli elementi della mappa (alberi, rocce, rovine…), costruite da
## primitive. Una superficie per colore, materiali condivisi da `Materials`.
## Generate una volta sola e riutilizzate da tutte le istanze MultiMesh.

static var _cache: Dictionary = {}


static func get_mesh(kind: String) -> ArrayMesh:
	if not _cache.has(kind):
		_cache[kind] = _build(kind)
	return _cache[kind] as ArrayMesh


static func _build(kind: String) -> ArrayMesh:
	var parts: Array = []  # [PrimitiveMesh, Transform3D, Color]
	match kind:
		"tree":
			parts.append([_cyl(0.18, 0.25, 1.6, 5), _at(0, 0.8, 0), Palette.BARK])
			parts.append([_sphere(1.2, 1.6), _at(0, 2.3, 0), Palette.LEAF])
			parts.append([_sphere(0.8, 1.0), _at(0.5, 2.9, 0.2), Palette.LEAF_LIGHT])
		"pine":
			parts.append([_cyl(0.15, 0.2, 1.0, 5), _at(0, 0.5, 0), Palette.BARK])
			parts.append([_cyl(0.0, 1.2, 1.8, 6), _at(0, 1.8, 0), Palette.PINE])
			parts.append([_cyl(0.0, 0.85, 1.5, 6), _at(0, 2.9, 0), Palette.PINE])
		"bush":
			parts.append([_sphere(0.7, 0.8), _at(0, 0.35, 0), Palette.LEAF])
			parts.append([_sphere(0.45, 0.6), _at(0.4, 0.3, 0.25), Palette.LEAF_LIGHT])
		"rock":
			parts.append([_sphere(0.8, 0.9, 5, 3), _at(0, 0.25, 0), Palette.ROCK])
			parts.append([_sphere(0.45, 0.5, 5, 3), _at(0.55, 0.15, 0.3), Palette.ROCK.darkened(0.15)])
		"ruin_wall":
			parts.append([_box(Vector3(2.0, 1.6, 0.35)), _at(0, 0.8, 0), Palette.CONCRETE])
			parts.append([_box(Vector3(0.9, 0.7, 0.35)), _at(-0.55, 1.95, 0), Palette.CONCRETE.darkened(0.1)])
			parts.append([_box(Vector3(0.12, 0.6, 0.12)), _at(0.6, 1.9, 0), Palette.RUST])
		"rubble":
			parts.append([_box(Vector3(0.7, 0.35, 0.5)), _rot(0.3, 0.0, 0.17, 0.4), Palette.CONCRETE])
			parts.append([_box(Vector3(0.5, 0.3, 0.6)), _rot(-0.4, 0.15, -0.3, 1.1), Palette.CONCRETE.darkened(0.15)])
			parts.append([_box(Vector3(0.4, 0.25, 0.3)), _rot(0.1, 0.4, 0.35, -0.6), Palette.RUST])
		"wreck":
			parts.append([_box(Vector3(1.8, 0.7, 3.6)), _at(0, 0.45, 0), Palette.METAL_WRECK])
			parts.append([_box(Vector3(1.6, 0.6, 1.7)), _at(0, 1.1, -0.2), Palette.RUST])
		_:
			parts.append([_box(Vector3.ONE), _at(0, 0.5, 0), Palette.ROCK])
	return _merge(parts)


static func _merge(parts: Array) -> ArrayMesh:
	var by_color: Dictionary = {}
	for part: Array in parts:
		var c: Color = part[2]
		if not by_color.has(c):
			by_color[c] = []
		(by_color[c] as Array).append(part)
	var mesh: ArrayMesh = ArrayMesh.new()
	for c: Color in by_color:
		var merged: SurfaceTool = SurfaceTool.new()
		for part: Array in by_color[c] as Array:
			merged.append_from(part[0] as PrimitiveMesh, 0, part[1] as Transform3D)
		# Ricostruisce i triangoli con normali piatte (stile low-poly).
		var arrays: Array = merged.commit_to_arrays()
		var verts: PackedVector3Array = arrays[Mesh.ARRAY_VERTEX]
		var st: SurfaceTool = SurfaceTool.new()
		st.begin(Mesh.PRIMITIVE_TRIANGLES)
		st.set_smooth_group(-1)
		if arrays[Mesh.ARRAY_INDEX] == null:
			for v: Vector3 in verts:
				st.add_vertex(v)
		else:
			for i: int in arrays[Mesh.ARRAY_INDEX] as PackedInt32Array:
				st.add_vertex(verts[i])
		st.generate_normals()
		st.commit(mesh)
		mesh.surface_set_material(mesh.get_surface_count() - 1, Materials.get_material(c))
	return mesh


static func _at(x: float, y: float, z: float) -> Transform3D:
	return Transform3D(Basis.IDENTITY, Vector3(x, y, z))


static func _rot(x: float, y: float, z: float, yaw: float) -> Transform3D:
	return Transform3D(Basis(Vector3.UP, yaw), Vector3(x, y, z))


static func _cyl(top: float, bottom: float, height: float, segments: int) -> CylinderMesh:
	var m: CylinderMesh = CylinderMesh.new()
	m.top_radius = top
	m.bottom_radius = bottom
	m.height = height
	m.radial_segments = segments
	m.rings = 1
	return m


static func _sphere(radius: float, height: float, segments: int = 6, rings: int = 3) -> SphereMesh:
	var m: SphereMesh = SphereMesh.new()
	m.radius = radius
	m.height = height
	m.radial_segments = segments
	m.rings = rings
	return m


static func _box(size: Vector3) -> BoxMesh:
	var m: BoxMesh = BoxMesh.new()
	m.size = size
	return m
