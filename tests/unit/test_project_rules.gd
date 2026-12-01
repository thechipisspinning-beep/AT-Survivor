extends TestCase
## Regole del progetto verificate automaticamente.

const CODE_DIRS: PackedStringArray = ["res://core", "res://autoload", "res://scenes", "res://systems", "res://ui", "res://art"]


func _gd_files(dir_path: String, out: PackedStringArray) -> void:
	if not DirAccess.dir_exists_absolute(dir_path):
		return
	for sub: String in DirAccess.get_directories_at(dir_path):
		_gd_files(dir_path.path_join(sub), out)
	for file: String in DirAccess.get_files_at(dir_path):
		if file.ends_with(".gd"):
			out.append(dir_path.path_join(file))


func _all_code() -> PackedStringArray:
	var files: PackedStringArray = PackedStringArray()
	for d: String in CODE_DIRS:
		_gd_files(d, files)
	return files


func _csv_keys() -> Dictionary:
	var keys: Dictionary = {}
	var f: FileAccess = FileAccess.open("res://localization/strings.csv", FileAccess.READ)
	var header: PackedStringArray = f.get_csv_line()
	assert_eq(header, PackedStringArray(["keys", "it", "en"]), "intestazione CSV")
	while not f.eof_reached():
		var row: PackedStringArray = f.get_csv_line()
		if row.size() == 1 and row[0] == "":
			continue
		assert_eq(row.size(), 3, "colonne della riga " + row[0])
		assert_false(keys.has(row[0]), "chiave duplicata " + row[0])
		for i: int in range(1, row.size()):
			assert_false(row[i].strip_edges().is_empty(), "traduzione mancante %s/%s" % [row[0], header[i]])
		keys[row[0]] = true
	return keys


func test_colors_only_from_palette() -> void:
	var regex: RegEx = RegEx.create_from_string("Color\\s*\\(")
	for path: String in _all_code():
		if path == "res://art/palette.gd":
			continue
		var text: String = FileAccess.get_file_as_string(path)
		assert_true(regex.search(text) == null, "colore scritto a mano in %s: usare Palette" % path)


func test_localization_table_is_complete() -> void:
	assert_true(_csv_keys().size() > 0)


func test_every_translated_key_exists() -> void:
	var keys: Dictionary = _csv_keys()
	var regex: RegEx = RegEx.create_from_string("tr\\(\"([A-Z0-9_]+)\"\\)")
	for path: String in _all_code():
		for m: RegExMatch in regex.search_all(FileAccess.get_file_as_string(path)):
			assert_true(keys.has(m.get_string(1)), "chiave %s usata in %s ma assente da strings.csv" % [m.get_string(1), path])


func test_core_does_not_depend_on_scene_tree() -> void:
	# La logica in core/ deve restare pura: niente nodi, niente accesso agli autoload.
	var forbidden: RegEx = RegEx.create_from_string("extends\\s+(Node|Node2D|Node3D|Control)\\b|get_tree\\(|get_node\\(|\\$[A-Za-z]|\\b(EventBus|Settings|DevTools)\\.")
	var files: PackedStringArray = PackedStringArray()
	_gd_files("res://core", files)
	for path: String in files:
		var found: RegExMatch = forbidden.search(FileAccess.get_file_as_string(path))
		assert_true(found == null, "%s dipende dalla scena: '%s'" % [path, found.get_string() if found else ""])


func test_all_scripts_are_typed() -> void:
	# Il progetto tratta le dichiarazioni non tipizzate come errori.
	assert_eq(int(ProjectSettings.get_setting("debug/gdscript/warnings/untyped_declaration")), 2)
