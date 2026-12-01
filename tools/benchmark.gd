extends SceneTree
## Benchmark progressivi (10, 50, 100, 250, 500, 1.000 abitanti).
##
## Uso:
##   godot --headless --path . -s res://tools/benchmark.gd -- [opzioni]
## Opzioni:
##   --sizes=10,50,100     dimensioni della popolazione
##   --steps=100           passi misurati per dimensione (default 100)
##   --warmup=10           passi di riscaldamento non misurati
##   --filter=testo        solo gli scenari il cui file contiene il testo
##   --out=percorso        cartella del report (default res://build/benchmark)
## Scrive `report.md` e `report.json`. Codice di uscita 0 se il report è stato scritto.

func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var runner: BenchmarkRunner = BenchmarkRunner.new()
	var filter: String = ""
	var out_dir: String = "res://build/benchmark"
	for arg: String in OS.get_cmdline_user_args():
		if arg.begins_with("--sizes="):
			var sizes: PackedInt32Array = PackedInt32Array()
			for part: String in arg.trim_prefix("--sizes=").split(",", false):
				sizes.append(part.to_int())
			runner.sizes = sizes
		elif arg.begins_with("--steps="):
			runner.measured_steps = maxi(1, arg.trim_prefix("--steps=").to_int())
		elif arg.begins_with("--warmup="):
			runner.warmup_steps = maxi(0, arg.trim_prefix("--warmup=").to_int())
		elif arg.begins_with("--filter="):
			filter = arg.trim_prefix("--filter=")
		elif arg.begins_with("--out="):
			out_dir = arg.trim_prefix("--out=")

	var scenarios: Array[BenchmarkScenario] = BenchmarkRunner.load_scenarios(filter)
	var results: Array[Dictionary] = []
	for scenario: BenchmarkScenario in scenarios:
		print("Scenario ", scenario.get_id(), " ...")
		results.append_array(runner.run_scenario(scenario))

	var info: Dictionary = BenchmarkRunner.machine_info()
	var markdown: String = BenchmarkRunner.to_markdown(scenarios, results, info)
	print(markdown)
	var abs_dir: String = ProjectSettings.globalize_path(out_dir)
	DirAccess.make_dir_recursive_absolute(abs_dir)
	var ok: bool = _write(abs_dir.path_join("report.md"), markdown)
	ok = _write(abs_dir.path_join("report.json"), JSON.stringify({"machine": info, "results": results}, "\t")) and ok
	quit(0 if ok and not scenarios.is_empty() else 1)


func _write(path: String, text: String) -> bool:
	var f: FileAccess = FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		push_error("Impossibile scrivere " + path)
		return false
	f.store_string(text)
	f.close()
	print("Scritto ", path)
	return true
