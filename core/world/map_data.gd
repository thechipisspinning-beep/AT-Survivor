class_name MapData
extends RefCounted
## Risultato del caricamento di una mappa: griglia, elementi decorativi/risorse e
## punto di partenza della colonia.

var id: String = ""
var grid: WorldGrid
## Ogni elemento: {"kind": String, "cell": Vector2i, "rotation": float (radianti), "scale": float}
var props: Array[Dictionary] = []
var spawn_cell: Vector2i = Vector2i.ZERO


func props_of_kind(kind: String) -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for p: Dictionary in props:
		if p["kind"] == kind:
			out.append(p)
	return out


func has_prop_at(cell: Vector2i) -> bool:
	for p: Dictionary in props:
		if p["cell"] == cell:
			return true
	return false
