class_name TerrainMeshBuilder
extends RefCounted
## Costruisce la mesh low-poly di un chunk della griglia: una faccia per cella
## (altezza a gradini) e pareti verticali dove la cella vicina è più bassa.
## Ombreggiatura piatta, colori per vertice dalla palette.

const EDGE_DEPTH: float = 3.0
const NEIGHBORS: Array[Vector2i] = [Vector2i(1, 0), Vector2i(-1, 0), Vector2i(0, 1), Vector2i(0, -1)]


static func build_chunk(grid: WorldGrid, chunk: Vector2i) -> ArrayMesh:
	var st: SurfaceTool = SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	# Gruppo di smussatura -1: normali piatte per triangolo (stile low-poly).
	st.set_smooth_group(-1)
	var origin: Vector2i = chunk * WorldGrid.CHUNK_SIZE
	var s: float = WorldGrid.CELL_SIZE
	for ly: int in WorldGrid.CHUNK_SIZE:
		for lx: int in WorldGrid.CHUNK_SIZE:
			var cell: Vector2i = origin + Vector2i(lx, ly)
			if not grid.is_inside(cell):
				continue
			var terrain: int = grid.get_terrain(cell)
			var h: float = grid.surface_height(cell)
			var x0: float = cell.x * s
			var z0: float = cell.y * s
			var top_color: Color = _jitter(Terrain.color(terrain), cell)
			_quad(st, Vector3(x0, h, z0), Vector3(x0 + s, h, z0), Vector3(x0 + s, h, z0 + s), Vector3(x0, h, z0 + s), top_color)
			for dir: Vector2i in NEIGHBORS:
				var n: Vector2i = cell + dir
				var nh: float = grid.surface_height(n) if grid.is_inside(n) else -EDGE_DEPTH
				if nh < h - 0.001:
					_wall(st, cell, dir, h, nh, _wall_color(terrain, cell))
	st.generate_normals()
	return st.commit()


## Colore leggermente variato per cella (deterministico) per l'aspetto low-poly.
static func _jitter(base: Color, cell: Vector2i) -> Color:
	var hv: int = hash(cell)
	var k: float = float(absi(hv) % 1000) / 1000.0
	return base.lightened(0.05 * k) if (hv & 1) == 0 else base.darkened(0.05 * k)


static func _wall_color(terrain: int, cell: Vector2i) -> Color:
	var base: Color = Palette.CLIFF
	if terrain == Terrain.Type.ROCK or terrain == Terrain.Type.CONCRETE:
		base = Terrain.color(terrain).darkened(0.25)
	elif terrain == Terrain.Type.SAND:
		base = Palette.SAND.darkened(0.2)
	return _jitter(base, cell)


static func _wall(st: SurfaceTool, cell: Vector2i, dir: Vector2i, top: float, bottom: float, color: Color) -> void:
	var s: float = WorldGrid.CELL_SIZE
	var x0: float = cell.x * s
	var z0: float = cell.y * s
	var a: Vector2 = Vector2(x0 + s, z0)
	var b: Vector2 = Vector2(x0, z0)
	if dir == Vector2i(1, 0):
		a = Vector2(x0 + s, z0 + s)
		b = Vector2(x0 + s, z0)
	elif dir == Vector2i(-1, 0):
		a = Vector2(x0, z0)
		b = Vector2(x0, z0 + s)
	elif dir == Vector2i(0, 1):
		a = Vector2(x0, z0 + s)
		b = Vector2(x0 + s, z0 + s)
	_quad(st, Vector3(a.x, top, a.y), Vector3(b.x, top, b.y), Vector3(b.x, bottom, b.y), Vector3(a.x, bottom, a.y), color)


## Quadrilatero (a, b, c, d) in senso orario visto dal lato visibile (convenzione di Godot).
static func _quad(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3, color: Color) -> void:
	st.set_color(color)
	for v: Vector3 in [a, b, c, a, c, d]:
		st.add_vertex(v)
