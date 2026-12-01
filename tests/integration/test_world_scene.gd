extends TestCase

var _world: Node3D


func after_each() -> void:
	if _world != null:
		_world.queue_free()
	TranslationServer.set_locale("it")


func _spawn() -> Node3D:
	TranslationServer.set_locale("it")
	_world = (load("res://scenes/world/world.tscn") as PackedScene).instantiate() as Node3D
	tree.root.add_child(_world)
	return _world


func test_world_builds_all_chunks_and_props() -> void:
	var w: Node3D = _spawn()
	await wait_physics_frames(2)
	var view: WorldView = w.get("world_view") as WorldView
	var map: MapData = w.get("map") as MapData
	assert_eq(view.chunk_meshes.size(), 9)
	var instances: int = 0
	for kind: String in view.prop_multimeshes:
		instances += (view.prop_multimeshes[kind] as MultiMeshInstance3D).multimesh.instance_count
	assert_eq(instances, map.props.size())


func test_camera_is_isometric_orthographic_and_starts_on_spawn() -> void:
	var w: Node3D = _spawn()
	await wait_physics_frames(2)
	var rig: IsoCameraRig = w.get("camera_rig") as IsoCameraRig
	var map: MapData = w.get("map") as MapData
	assert_eq(rig.camera.projection, Camera3D.PROJECTION_ORTHOGONAL)
	assert_almost_eq(rad_to_deg(-rig.camera.rotation.x), IsoCameraMath.PITCH_DEG, 0.01)
	var spawn: Vector3 = map.grid.cell_to_world(map.spawn_cell)
	assert_lt(Vector2(rig.target.x, rig.target.z).distance_to(Vector2(spawn.x, spawn.z)), 0.01)
	# Il punto di partenza è al centro dello schermo.
	var screen: Vector2 = rig.camera.unproject_position(spawn)
	var center: Vector2 = w.get_viewport().get_visible_rect().size / 2.0
	assert_lt(screen.distance_to(center), 2.0, "spawn al centro dello schermo")


func test_camera_rotation_zoom_and_bounds() -> void:
	var w: Node3D = _spawn()
	await wait_physics_frames(1)
	var rig: IsoCameraRig = w.get("camera_rig") as IsoCameraRig
	rig.rotate_step(1)
	rig.zoom_by(100.0)
	rig.focus(Vector3(-500, 0, -500))
	rig.snap()
	assert_almost_eq(rig.rotation.y, IsoCameraMath.yaw_for_index(1), 0.001)
	assert_almost_eq(rig.camera.size, IsoCameraMath.ZOOM_MAX)
	assert_eq(Vector2(rig.target.x, rig.target.z), Vector2.ZERO)


func test_time_flows_and_speed_buttons_work() -> void:
	var w: Node3D = _spawn()
	await wait_physics_frames(1)
	var clock: SimClock = w.get("clock") as SimClock
	var start: int = clock.tick
	w.call("_process", 10.0)
	assert_eq(clock.tick - start, 24, "10 s reali a 1× = 24 minuti di gioco")
	var hud: TimeHud = w.get("time_hud") as TimeHud
	var buttons: Array[Node] = hud.find_children("*", "Button", true, false)
	assert_eq(buttons.size(), 4)
	(buttons[0] as Button).emit_signal("pressed")
	assert_true(clock.is_paused())
	w.call("_process", 10.0)
	assert_eq(clock.tick - start, 24, "in pausa il tempo non scorre")
	(buttons[3] as Button).emit_signal("pressed")
	assert_eq(clock.get_speed(), 10)
	assert_true((hud.get_node("%DateLabel") as Label).text.begins_with("Anno 1 · Primavera, giorno 1 · "))


func test_day_night_follows_the_clock() -> void:
	var w: Node3D = _spawn()
	await wait_physics_frames(1)
	var clock: SimClock = w.get("clock") as SimClock
	var dn: DayNight = w.get("day_night") as DayNight
	clock.tick = 13 * 60
	dn.update_from_clock(clock)
	var noon_energy: float = (w.get_node("Sun") as DirectionalLight3D).light_energy
	assert_gt(dn.daylight, 0.95)
	clock.tick = 23 * 60
	dn.update_from_clock(clock)
	assert_lt(dn.daylight, 0.05)
	assert_lt((w.get_node("Sun") as DirectionalLight3D).light_energy, noon_energy)


func test_input_actions_exist() -> void:
	for action: String in ["camera_pan_left", "camera_pan_right", "camera_pan_up", "camera_pan_down",
			"camera_rotate_left", "camera_rotate_right", "camera_zoom_in", "camera_zoom_out",
			"camera_drag", "speed_toggle_pause", "speed_1", "speed_2", "speed_3"]:
		assert_true(InputMap.has_action(action), action)
		assert_gt(InputMap.action_get_events(action).size(), 0, action)
