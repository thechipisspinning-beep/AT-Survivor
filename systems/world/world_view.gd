class_name WorldView
extends Node3D
## Rappresentazione 3D della mappa: una mesh per chunk di terreno e un MultiMesh
## per ogni tipo di elemento (alberi, rocce, rovine…), quindi pochi draw call.

var chunk_meshes: Dictionary = {}  # Vector2i -> MeshInstance3D
var prop_multimeshes: Dictionary = {}  # kind -> MultiMeshInstance3D


func build(map: MapData) -> void:
	for child: Node in get_children():
		child.queue_free()
	chunk_meshes.clear()
	prop_multimeshes.clear()
	var terrain_material: StandardMaterial3D = Materials.get_vertex_color_material()
	for c: Vector2i in map.grid.chunk_coords():
		var mi: MeshInstance3D = MeshInstance3D.new()
		mi.name = "Chunk_%d_%d" % [c.x, c.y]
		mi.mesh = TerrainMeshBuilder.build_chunk(map.grid, c)
		mi.material_override = terrain_material
		add_child(mi)
		chunk_meshes[c] = mi
	var by_kind: Dictionary = {}
	for p: Dictionary in map.props:
		var kind: String = p["kind"]
		if not by_kind.has(kind):
			by_kind[kind] = []
		(by_kind[kind] as Array).append(p)
	var kinds: Array = by_kind.keys()
	kinds.sort()
	for kind: String in kinds:
		var list: Array = by_kind[kind] as Array
		var mm: MultiMesh = MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = PropMeshes.get_mesh(kind)
		mm.instance_count = list.size()
		for i: int in list.size():
			var p: Dictionary = list[i] as Dictionary
			var cell: Vector2i = p["cell"]
			var s: float = float(p["scale"])
			var basis: Basis = Basis(Vector3.UP, float(p["rotation"])).scaled(Vector3(s, s, s))
			mm.set_instance_transform(i, Transform3D(basis, map.grid.cell_to_world(cell)))
		var mmi: MultiMeshInstance3D = MultiMeshInstance3D.new()
		mmi.name = "Props_" + kind
		mmi.multimesh = mm
		add_child(mmi)
		prop_multimeshes[kind] = mmi
