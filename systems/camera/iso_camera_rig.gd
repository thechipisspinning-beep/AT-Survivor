class_name IsoCameraRig
extends Node3D
## Camera isometrica ortografica: spostamento (tastiera, trascinamento, bordo touch),
## zoom (rotella, pizzico), rotazione a scatti di 90° (Q/E, rotazione a due dita).

@export var pan_speed: float = 1.2
@export var zoom_step: float = 1.15
@export var distance: float = 140.0
@export var smoothing: float = 10.0

var world_extent: Vector2 = Vector2(100, 100)
var target: Vector3 = Vector3.ZERO
var yaw_index: int = 0
var zoom: float = 40.0

var _yaw: float = IsoCameraMath.yaw_for_index(0)
var _shown_target: Vector3 = Vector3.ZERO
var _shown_zoom: float = 40.0
var _touches: Dictionary = {}  # indice -> posizione
var _pinch_start_distance: float = 0.0
var _pinch_start_zoom: float = 0.0
var _twist_start_angle: float = 0.0
var _twist_applied: int = 0

@onready var camera: Camera3D = $Camera3D


func _ready() -> void:
	camera.projection = Camera3D.PROJECTION_ORTHOGONAL
	camera.near = 1.0
	camera.far = distance * 3.0
	snap()


## Porta subito la camera nello stato richiesto (senza interpolazione).
func snap() -> void:
	_yaw = IsoCameraMath.yaw_for_index(yaw_index)
	_shown_target = target
	_shown_zoom = zoom
	_apply()


func focus(point: Vector3, immediate: bool = false) -> void:
	target = IsoCameraMath.clamp_target(point, world_extent)
	if immediate:
		snap()


func rotate_step(steps: int) -> void:
	yaw_index = posmod(yaw_index + steps, 4)


func zoom_by(factor: float) -> void:
	zoom = IsoCameraMath.clamp_zoom(zoom * factor)


func _process(delta: float) -> void:
	var input: Vector2 = Input.get_vector("camera_pan_left", "camera_pan_right", "camera_pan_down", "camera_pan_up")
	if input != Vector2.ZERO:
		target += IsoCameraMath.pan_offset(input, _yaw, zoom * pan_speed * delta)
		target = IsoCameraMath.clamp_target(target, world_extent)
	var t: float = 1.0 - exp(-smoothing * delta)
	var goal_yaw: float = IsoCameraMath.yaw_for_index(yaw_index)
	_yaw = lerp_angle(_yaw, goal_yaw, t)
	_shown_target = _shown_target.lerp(target, t)
	_shown_zoom = lerpf(_shown_zoom, zoom, t)
	_apply()


func _apply() -> void:
	rotation = Vector3(0, _yaw, 0)
	position = _shown_target
	var pitch: float = deg_to_rad(IsoCameraMath.PITCH_DEG)
	camera.position = Vector3(0, sin(pitch), cos(pitch)) * distance
	camera.rotation = Vector3(-pitch, 0, 0)
	camera.size = _shown_zoom


func _unhandled_input(event: InputEvent) -> void:
	if event.is_action_pressed("camera_rotate_left"):
		rotate_step(-1)
	elif event.is_action_pressed("camera_rotate_right"):
		rotate_step(1)
	elif event.is_action_pressed("camera_zoom_in"):
		zoom_by(1.0 / zoom_step)
	elif event.is_action_pressed("camera_zoom_out"):
		zoom_by(zoom_step)
	elif event is InputEventMouseMotion and Input.is_action_pressed("camera_drag"):
		_drag((event as InputEventMouseMotion).relative)
	elif event is InputEventMagnifyGesture:
		zoom_by(1.0 / (event as InputEventMagnifyGesture).factor)
	elif event is InputEventScreenTouch:
		_on_touch(event as InputEventScreenTouch)
	elif event is InputEventScreenDrag:
		_on_screen_drag(event as InputEventScreenDrag)


func _drag(relative: Vector2) -> void:
	target += IsoCameraMath.drag_offset(relative, _yaw, zoom, get_viewport().get_visible_rect().size.y)
	target = IsoCameraMath.clamp_target(target, world_extent)
	_shown_target = target


func _on_touch(e: InputEventScreenTouch) -> void:
	if e.pressed:
		_touches[e.index] = e.position
	else:
		_touches.erase(e.index)
	if _touches.size() == 2:
		var pts: Array = _touches.values()
		var a: Vector2 = pts[0]
		var b: Vector2 = pts[1]
		_pinch_start_distance = a.distance_to(b)
		_pinch_start_zoom = zoom
		_twist_start_angle = (b - a).angle()
		_twist_applied = 0


func _on_screen_drag(e: InputEventScreenDrag) -> void:
	_touches[e.index] = e.position
	if _touches.size() == 1:
		_drag(e.relative)
	elif _touches.size() == 2 and _pinch_start_distance > 0.0:
		var pts: Array = _touches.values()
		var a: Vector2 = pts[0]
		var b: Vector2 = pts[1]
		zoom = IsoCameraMath.clamp_zoom(_pinch_start_zoom * _pinch_start_distance / maxf(a.distance_to(b), 1.0))
		# Rotazione a due dita: uno scatto ogni 45° di torsione.
		var twist: float = wrapf((b - a).angle() - _twist_start_angle, -PI, PI)
		var steps: int = int(twist / deg_to_rad(45.0))
		if steps != _twist_applied:
			rotate_step(steps - _twist_applied)
			_twist_applied = steps
