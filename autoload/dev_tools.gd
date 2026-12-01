extends Node
## Strumenti di sviluppo da riga di comando (dopo `--`):
##   --lang=it|en          lingua dell'interfaccia (non salvata)
##   --shot=SEC:PERCORSO   salva uno screenshot dopo SEC secondi (ripetibile)
##   --quit-at=SEC         chiude il gioco dopo SEC secondi
##   --scene=res://...     apre una scena diversa da quella principale
## Esempio:
##   xvfb-run -a godot --path . -- --shot=2:/tmp/a.png --quit-at=2.5

var _shots: Array[Dictionary] = []
var _quit_at: float = -1.0
var _elapsed: float = 0.0


func _ready() -> void:
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--lang="):
			TranslationServer.set_locale(arg.trim_prefix("--lang="))
		elif arg.begins_with("--shot="):
			var spec: String = arg.trim_prefix("--shot=")
			var sep: int = spec.find(":")
			if sep > 0:
				_shots.append({"at": spec.substr(0, sep).to_float(), "path": spec.substr(sep + 1)})
		elif arg.begins_with("--quit-at="):
			_quit_at = arg.trim_prefix("--quit-at=").to_float()
		elif arg.begins_with("--scene="):
			_change_scene_deferred.call_deferred(arg.trim_prefix("--scene="))
	set_process(not _shots.is_empty() or _quit_at > 0.0)


func _change_scene_deferred(path: String) -> void:
	get_tree().change_scene_to_file(path)


func _process(delta: float) -> void:
	_elapsed += delta
	for shot: Dictionary in _shots.duplicate():
		if _elapsed >= float(shot["at"]):
			_shots.erase(shot)
			_save_screenshot(str(shot["path"]))
	if _quit_at > 0.0 and _elapsed >= _quit_at:
		get_tree().quit()


func _save_screenshot(path: String) -> void:
	var image: Image = get_viewport().get_texture().get_image()
	var err: Error = image.save_png(path)
	print("Screenshot %s: %s" % [path, error_string(err)])
