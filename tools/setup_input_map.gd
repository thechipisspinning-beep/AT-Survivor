extends SceneTree
## Scrive la mappa degli input in project.godot. Eseguire dopo ogni modifica:
##   godot --headless --path . -s res://tools/setup_input_map.gd
## Il gioco legge solo azioni, mai tasti: così tastiera, mouse e touch si
## possono rimappare senza toccare il codice.


func _key(code: Key) -> InputEventKey:
	var e: InputEventKey = InputEventKey.new()
	e.physical_keycode = code
	return e


func _mouse(button: MouseButton) -> InputEventMouseButton:
	var e: InputEventMouseButton = InputEventMouseButton.new()
	e.button_index = button
	return e


func _initialize() -> void:
	var actions: Dictionary = {
		"camera_pan_left": [_key(KEY_A), _key(KEY_LEFT)],
		"camera_pan_right": [_key(KEY_D), _key(KEY_RIGHT)],
		"camera_pan_up": [_key(KEY_W), _key(KEY_UP)],
		"camera_pan_down": [_key(KEY_S), _key(KEY_DOWN)],
		"camera_rotate_left": [_key(KEY_Q)],
		"camera_rotate_right": [_key(KEY_E)],
		"camera_zoom_in": [_mouse(MOUSE_BUTTON_WHEEL_UP), _key(KEY_EQUAL), _key(KEY_KP_ADD)],
		"camera_zoom_out": [_mouse(MOUSE_BUTTON_WHEEL_DOWN), _key(KEY_MINUS), _key(KEY_KP_SUBTRACT)],
		"camera_drag": [_mouse(MOUSE_BUTTON_RIGHT), _mouse(MOUSE_BUTTON_MIDDLE)],
		"speed_toggle_pause": [_key(KEY_SPACE)],
		"speed_1": [_key(KEY_1)],
		"speed_2": [_key(KEY_2)],
		"speed_3": [_key(KEY_3)],
	}
	for action: String in actions:
		var events: Array = actions[action] as Array
		ProjectSettings.set_setting("input/" + action, {"deadzone": 0.2, "events": events})
	var err: Error = ProjectSettings.save()
	print("Mappa input salvata: ", error_string(err))
	quit(0 if err == OK else 1)
