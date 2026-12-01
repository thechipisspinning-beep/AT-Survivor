extends TestCase

var _path: String = ""


func before_each() -> void:
	_path = OS.get_user_data_dir().path_join("test_settings_%d.json" % Time.get_ticks_usec())


func after_each() -> void:
	if FileAccess.file_exists(_path):
		DirAccess.remove_absolute(_path)


func test_platform_defaults() -> void:
	assert_eq(GameSettings.create_default(GameSettings.Platform.DESKTOP).max_full_npcs, 80)
	assert_eq(GameSettings.create_default(GameSettings.Platform.MOBILE).max_full_npcs, 40)


func test_max_full_npcs_is_configurable_within_limits() -> void:
	var s: GameSettings = GameSettings.new()
	assert_eq(s.set_max_full_npcs(120), 120)
	assert_eq(s.set_max_full_npcs(1), GameSettings.FULL_NPCS_MIN)
	assert_eq(s.set_max_full_npcs(5000), GameSettings.FULL_NPCS_MAX)


func test_language_validation() -> void:
	var s: GameSettings = GameSettings.new()
	assert_true(s.set_language("en"))
	assert_false(s.set_language("xx"))
	assert_eq(s.language, "en")


func test_save_and_load_round_trip() -> void:
	var s: GameSettings = GameSettings.create_default(GameSettings.Platform.DESKTOP)
	s.set_language("en")
	s.set_max_full_npcs(64)
	s.adaptive_full_npcs = false
	assert_eq(SettingsStore.save_to(_path, s), OK)
	var loaded: GameSettings = SettingsStore.load_from(_path, GameSettings.Platform.DESKTOP)
	assert_eq(loaded.to_dict(), s.to_dict())


func test_missing_file_gives_platform_defaults() -> void:
	var loaded: GameSettings = SettingsStore.load_from(_path, GameSettings.Platform.MOBILE)
	assert_eq(loaded.max_full_npcs, 40)


func test_invalid_values_fall_back_to_defaults() -> void:
	var defaults: GameSettings = GameSettings.create_default(GameSettings.Platform.DESKTOP)
	var s: GameSettings = GameSettings.from_dict({"language": "zz", "max_full_npcs": "tanti", "adaptive_full_npcs": 3}, defaults)
	assert_eq(s.to_dict(), defaults.to_dict())
	var clamped: GameSettings = GameSettings.from_dict({"max_full_npcs": 9999}, defaults)
	assert_eq(clamped.max_full_npcs, GameSettings.FULL_NPCS_MAX)
