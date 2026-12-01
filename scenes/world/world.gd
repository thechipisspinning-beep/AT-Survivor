extends Node3D
## Scena del mondo (M1): mappa iniziale, camera isometrica, tempo simulato,
## ciclo giorno/notte e barra del tempo. Da M2 ospiterà la simulazione della colonia.

const MAP_PATH: String = "res://data/maps/start_zone.json"
const CALENDAR_PATH: String = "res://data/config/calendar.tres"
const WORLD_SEED: int = 20261201

var map: MapData
var clock: SimClock
## Tick simulati dall'avvio della scena (la simulazione vera arriverà da M2).
var ticks_simulated: int = 0

@onready var world_view: WorldView = $WorldView
@onready var camera_rig: IsoCameraRig = $CameraRig
@onready var day_night: DayNight = $DayNight
@onready var time_hud: TimeHud = %TimeHud
@onready var hint_label: Label = %HintLabel


func _ready() -> void:
	map = MapLoader.load_file(MAP_PATH, WORLD_SEED)
	clock = SimClock.new(load(CALENDAR_PATH) as CalendarConfig)
	world_view.build(map)
	camera_rig.world_extent = map.grid.world_extent()
	camera_rig.focus(map.grid.cell_to_world(map.spawn_cell), true)
	var touch: bool = DisplayServer.is_touchscreen_available()
	time_hud.setup(clock.config.speeds, touch)
	time_hud.speed_selected.connect(_on_speed_selected)
	hint_label.add_theme_color_override("font_color", Palette.UI_TEXT)
	hint_label.add_theme_color_override("font_outline_color", Palette.UI_BACKGROUND)
	hint_label.text = tr("HINT_CAMERA_TOUCH") if touch else tr("HINT_CAMERA_DESKTOP")
	_apply_dev_options()
	_refresh()


## Opzioni di sviluppo per screenshot e misure (vedi autoload/dev_tools.gd).
func _apply_dev_options() -> void:
	if DevTools.get_arg("hour") != "":
		clock.tick = clock.day_index() * clock.config.minutes_per_day + int(DevTools.get_arg("hour").to_float() * 60.0)
	if DevTools.get_arg("day") != "":
		clock.tick += (DevTools.get_arg("day").to_int() - 1) * clock.config.minutes_per_day
	if DevTools.get_arg("speed") != "":
		clock.set_speed_index(DevTools.get_arg("speed").to_int())
	if DevTools.get_arg("cam-zoom") != "":
		camera_rig.zoom = IsoCameraMath.clamp_zoom(DevTools.get_arg("cam-zoom").to_float())
	if DevTools.get_arg("cam-rot") != "":
		camera_rig.rotate_step(DevTools.get_arg("cam-rot").to_int())
	camera_rig.snap()


func _process(delta: float) -> void:
	var ticks: int = clock.advance(delta)
	ticks_simulated += ticks
	_refresh()


func _refresh() -> void:
	day_night.update_from_clock(clock)
	time_hud.show_clock(clock)


func _on_speed_selected(index: int) -> void:
	clock.set_speed_index(index)
	_refresh()


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("speed_toggle_pause"):
		clock.set_speed_index(1 if clock.is_paused() else 0)
	elif event.is_action_pressed("speed_1"):
		clock.set_speed_index(1)
	elif event.is_action_pressed("speed_2"):
		clock.set_speed_index(2)
	elif event.is_action_pressed("speed_3"):
		clock.set_speed_index(3)
	else:
		return
	_refresh()
