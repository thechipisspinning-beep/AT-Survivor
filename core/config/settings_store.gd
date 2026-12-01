class_name SettingsStore
extends RefCounted
## Lettura e scrittura (atomica) delle impostazioni su file JSON.


static func load_from(path: String, platform: GameSettings.Platform) -> GameSettings:
	var defaults: GameSettings = GameSettings.create_default(platform)
	if not FileAccess.file_exists(path):
		return defaults
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if parsed is Dictionary:
		return GameSettings.from_dict(parsed as Dictionary, defaults)
	push_warning("Impostazioni illeggibili, uso i valori predefiniti: " + path)
	return defaults


## Scrive su un file temporaneo e poi lo rinomina: un'interruzione non lascia file a metà.
static func save_to(path: String, settings: GameSettings) -> Error:
	var tmp_path: String = path + ".tmp"
	var file: FileAccess = FileAccess.open(tmp_path, FileAccess.WRITE)
	if file == null:
		return FileAccess.get_open_error()
	file.store_string(JSON.stringify(settings.to_dict(), "\t"))
	file.close()
	return DirAccess.rename_absolute(tmp_path, path)
