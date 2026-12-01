extends Control
## Schermata iniziale provvisoria (M0). Da M1 porta al mondo isometrico.

const MILESTONE: String = "M0"

@onready var _title: Label = %Title
@onready var _subtitle: Label = %Subtitle
@onready var _build_info: Label = %BuildInfo
@onready var _background: ColorRect = %Background


func _ready() -> void:
	_background.color = Palette.UI_BACKGROUND
	_title.add_theme_color_override("font_color", Palette.UI_ACCENT)
	_subtitle.add_theme_color_override("font_color", Palette.UI_TEXT)
	_build_info.add_theme_color_override("font_color", Palette.UI_TEXT_MUTED)
	_refresh_texts()
	EventBus.settings_changed.connect(_refresh_texts)


func _notification(what: int) -> void:
	if what == NOTIFICATION_TRANSLATION_CHANGED and is_node_ready():
		_refresh_texts()


func _refresh_texts() -> void:
	_title.text = tr("GAME_TITLE")
	_subtitle.text = tr("BOOT_SUBTITLE")
	_build_info.text = tr("BOOT_BUILD_INFO") % [ProjectSettings.get_setting("application/config/version"), MILESTONE]
