extends Node
## Impostazioni del giocatore, salvate in `user://settings.json`.

const PATH: String = "user://settings.json"

var current: GameSettings


func _ready() -> void:
	var platform: GameSettings.Platform = GameSettings.Platform.MOBILE if OS.has_feature("mobile") else GameSettings.Platform.DESKTOP
	current = SettingsStore.load_from(PATH, platform)
	_apply()


func save() -> void:
	var err: Error = SettingsStore.save_to(PATH, current)
	if err != OK:
		push_warning("Salvataggio impostazioni fallito: %s" % error_string(err))
	_apply()
	EventBus.settings_changed.emit()


func _apply() -> void:
	TranslationServer.set_locale(current.language)
