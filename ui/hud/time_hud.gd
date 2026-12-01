class_name TimeHud
extends PanelContainer
## Barra del tempo: data di gioco e pulsanti di velocità (pausa, 1×, 3×, 10×).
## Pulsanti grandi su mobile per il tocco.

signal speed_selected(index: int)

const SEASON_KEYS: PackedStringArray = ["SEASON_SPRING", "SEASON_SUMMER", "SEASON_AUTUMN", "SEASON_WINTER"]

var _buttons: Array[Button] = []
var _speeds: PackedInt32Array = PackedInt32Array()

@onready var _date_label: Label = %DateLabel
@onready var _speed_box: HBoxContainer = %SpeedBox


func setup(speeds: PackedInt32Array, touch_friendly: bool) -> void:
	_speeds = speeds
	var group: ButtonGroup = ButtonGroup.new()
	for i: int in speeds.size():
		var b: Button = Button.new()
		b.toggle_mode = true
		b.button_group = group
		b.focus_mode = Control.FOCUS_NONE
		b.custom_minimum_size = Vector2(64, 56) if touch_friendly else Vector2(44, 32)
		b.pressed.connect(func() -> void: speed_selected.emit(i))
		_speed_box.add_child(b)
		_buttons.append(b)
	_refresh_button_texts()


func show_clock(clock: SimClock) -> void:
	_date_label.text = tr("HUD_DATE") % [clock.year(), tr(SEASON_KEYS[int(clock.season())]), clock.day_of_season(), clock.hour(), clock.minute()]
	for i: int in _buttons.size():
		_buttons[i].set_pressed_no_signal(i == clock.speed_index)


func _notification(what: int) -> void:
	if what == NOTIFICATION_TRANSLATION_CHANGED and is_node_ready():
		_refresh_button_texts()


func _refresh_button_texts() -> void:
	for i: int in _buttons.size():
		_buttons[i].text = tr("SPEED_PAUSE") if _speeds[i] == 0 else tr("SPEED_MULTIPLIER") % _speeds[i]
