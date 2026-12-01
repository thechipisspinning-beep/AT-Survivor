class_name Materials
extends RefCounted
## Materiali condivisi, uno per colore della palette.
##
## Riutilizzare lo stesso materiale riduce i cambi di stato della GPU (importante su
## Android) e mantiene lo stile coerente. Stile low-poly a ombreggiatura piatta,
## compatibile con i renderer Forward+ (PC) e Mobile (Android).

static var _cache: Dictionary = {}


## Materiale opaco condiviso per `color`.
static func get_material(color: Color) -> StandardMaterial3D:
	var key: String = color.to_html(false)
	if _cache.has(key):
		return _cache[key] as StandardMaterial3D
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.95
	mat.metallic_specular = 0.2
	_cache[key] = mat
	return mat


## Materiale bianco che usa il colore dei vertici o delle istanze MultiMesh.
static func get_vertex_color_material() -> StandardMaterial3D:
	const KEY: String = "__vertex_color__"
	if _cache.has(KEY):
		return _cache[KEY] as StandardMaterial3D
	var mat: StandardMaterial3D = StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	# I colori della palette sono sRGB: senza questo apparirebbero sbiaditi.
	mat.vertex_color_is_srgb = true
	mat.roughness = 0.95
	mat.metallic_specular = 0.2
	_cache[KEY] = mat
	return mat


static func cached_count() -> int:
	return _cache.size()
