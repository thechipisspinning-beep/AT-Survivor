extends TestCase

var _scene: Control


func after_each() -> void:
	if _scene != null:
		_scene.queue_free()
	TranslationServer.set_locale("it")


func _spawn() -> Control:
	var packed: PackedScene = load("res://scenes/boot/boot.tscn") as PackedScene
	_scene = packed.instantiate() as Control
	tree.root.add_child(_scene)
	return _scene


func test_boot_scene_shows_localized_texts() -> void:
	TranslationServer.set_locale("it")
	var scene: Control = _spawn()
	await wait_physics_frames(2)
	assert_eq((scene.get_node("%Title") as Label).text, "Project Eden")
	assert_eq((scene.get_node("%Subtitle") as Label).text, "Una comunità che vive per generazioni")
	assert_true((scene.get_node("%BuildInfo") as Label).text.contains("M1"))
	assert_eq((scene.get_node("%StartButton") as Button).text, "Inizia")


func test_language_switch_updates_texts() -> void:
	var scene: Control = _spawn()
	await wait_physics_frames(1)
	TranslationServer.set_locale("en")
	await wait_physics_frames(2)
	assert_eq((scene.get_node("%Subtitle") as Label).text, "A community that lives for generations")
