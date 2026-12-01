extends Control
## Schermata iniziale provvisoria: titolo e pulsante per entrare nel mondo.

const MILESTONE: String = "M1"
const WORLD_SCENE: String = "res://scenes/world/world.tscn"

@onready var _title: Label = %Title
@onready var _subtitle: Label = %Subtitle
@onready var _build_info: Label = %BuildInfo
@onready var _background: ColorRect = %Background
@onready var _start_button: Button = %StartButton


func _ready() -> void:
	_background.color = Palette.UI_BACKGROUND
	_title.add_theme_color_override("font_color", Palette.UI_ACCENT)
	_subtitle.add_theme_color_override("font_color", Palette.UI_TEXT)
	_build_info.add_theme_color_override("font_color", Palette.UI_TEXT_MUTED)
	_start_button.pressed.connect(_on_start)
	_focus_start.call_deferred()
	_refresh_texts()
	EventBus.settings_changed.connect(_refresh_texts)


func _notification(what: int) -> void:
	if what == NOTIFICATION_TRANSLATION_CHANGED and is_node_ready():
		_refresh_texts()


func _refresh_texts() -> void:
	_title.text = tr("GAME_TITLE")
	_subtitle.text = tr("BOOT_SUBTITLE")
	_start_button.text = tr("BOOT_START")
	_build_info.text = tr("BOOT_BUILD_INFO") % [ProjectSettings.get_setting("application/config/version"), MILESTONE]


func _on_start() -> void:
	get_tree().change_scene_to_file(WORLD_SCENE)


func _focus_start() -> void:
	if is_inside_tree():
		_start_button.grab_focus()
