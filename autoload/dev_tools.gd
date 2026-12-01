extends Node
## Strumenti di sviluppo da riga di comando (dopo `--`):
##   --lang=it|en          lingua dell'interfaccia (non salvata)
##   --shot=SEC:PERCORSO   salva uno screenshot dopo SEC secondi (ripetibile)
##   --quit-at=SEC         chiude il gioco dopo SEC secondi
##   --scene=res://...     apre una scena diversa da quella principale
##   --perf=SEC            dopo 1 s misura per SEC secondi FPS, tempi di frame e draw call, poi esce
## Opzioni lette dalle scene tramite `DevTools.get_arg(nome)`, es. nel mondo:
##   --hour=22  --speed=0  --cam-zoom=90  --cam-rot=1
## Esempio:
##   xvfb-run -a godot --path . -- --shot=2:/tmp/a.png --quit-at=2.5

var _shots: Array[Dictionary] = []
var _quit_at: float = -1.0
var _elapsed: float = 0.0
var _args: Dictionary = {}
var _perf_seconds: float = -1.0
var _perf_frames: PackedFloat32Array = PackedFloat32Array()
var _perf_draw_calls: int = 0
var _perf_primitives: int = 0


func _ready() -> void:
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--") and arg.contains("="):
			_args[arg.substr(2, arg.find("=") - 2)] = arg.substr(arg.find("=") + 1)
		if arg.begins_with("--perf="):
			_perf_seconds = arg.trim_prefix("--perf=").to_float()
		elif arg.begins_with("--lang="):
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
	set_process(not _shots.is_empty() or _quit_at > 0.0 or _perf_seconds > 0.0)


## Valore di un'opzione `--nome=valore` della riga di comando ("" se assente).
func get_arg(arg_name: String) -> String:
	return str(_args.get(arg_name, ""))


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
	if _perf_seconds > 0.0 and _elapsed > 1.0:
		_perf_frames.append(delta * 1000.0)
		_perf_draw_calls = maxi(_perf_draw_calls, int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)))
		_perf_primitives = maxi(_perf_primitives, int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)))
		if _elapsed >= 1.0 + _perf_seconds:
			_report_perf()
			get_tree().quit()


func _report_perf() -> void:
	var sorted: PackedFloat32Array = _perf_frames.duplicate()
	sorted.sort()
	var total: float = 0.0
	for v: float in sorted:
		total += v
	var mean: float = total / maxf(sorted.size(), 1.0)
	print("PERF frame=%d media_ms=%.2f fps_medi=%.1f p95_ms=%.2f max_ms=%.2f draw_call_max=%d primitive_max=%d renderer=%s gpu=%s" % [
		sorted.size(), mean, 1000.0 / maxf(mean, 0.001), sorted[int(sorted.size() * 0.95)], sorted[sorted.size() - 1],
		_perf_draw_calls, _perf_primitives, RenderingServer.get_current_rendering_method(), RenderingServer.get_video_adapter_name()])


func _save_screenshot(path: String) -> void:
	var image: Image = get_viewport().get_texture().get_image()
	var err: Error = image.save_png(path)
	print("Screenshot %s: %s" % [path, error_string(err)])
