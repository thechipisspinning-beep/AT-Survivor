class_name BenchmarkRunner
extends RefCounted
## Esegue gli scenari per ogni dimensione di popolazione e produce un report
## in Markdown e JSON. Usato da `tools/benchmark.gd` (riga di comando) e dai test.

const SCENARIO_DIR: String = "res://tools/benchmark/scenarios"
const DEFAULT_SIZES: PackedInt32Array = [10, 50, 100, 250, 500, 1000]

var sizes: PackedInt32Array = DEFAULT_SIZES
var warmup_steps: int = 10
var measured_steps: int = 100
var seed_value: int = 12345


## Misura uno scenario per tutte le dimensioni. Ogni risultato contiene media,
## p95 e massimo in millisecondi per passo.
func run_scenario(scenario: BenchmarkScenario) -> Array[Dictionary]:
	var results: Array[Dictionary] = []
	for population: int in sizes:
		scenario.setup(population, DeterministicRng.new(seed_value))
		for i: int in warmup_steps:
			scenario.step()
		var samples: PackedFloat64Array = PackedFloat64Array()
		samples.resize(measured_steps)
		for i: int in measured_steps:
			var t0: int = Time.get_ticks_usec()
			scenario.step()
			samples[i] = (Time.get_ticks_usec() - t0) / 1000.0
		scenario.teardown()
		results.append(summarize(scenario.get_id(), population, samples))
	return results


static func summarize(scenario_id: String, population: int, samples: PackedFloat64Array) -> Dictionary:
	var sorted: PackedFloat64Array = samples.duplicate()
	sorted.sort()
	var total: float = 0.0
	for v: float in sorted:
		total += v
	var count: int = sorted.size()
	var p95_index: int = clampi(ceili(count * 0.95) - 1, 0, count - 1)
	return {
		"scenario": scenario_id,
		"population": population,
		"steps": count,
		"mean_ms": total / count if count > 0 else 0.0,
		"p95_ms": sorted[p95_index] if count > 0 else 0.0,
		"max_ms": sorted[count - 1] if count > 0 else 0.0,
	}


static func machine_info() -> Dictionary:
	var version: Dictionary = Engine.get_version_info()
	return {
		"godot": str(version.get("string", "")),
		"os": OS.get_name(),
		"cpu": OS.get_processor_name(),
		"cpu_count": OS.get_processor_count(),
		"debug_build": OS.is_debug_build(),
		"date": Time.get_datetime_string_from_system(true),
	}


static func to_markdown(scenarios: Array[BenchmarkScenario], results: Array[Dictionary], info: Dictionary) -> String:
	var lines: PackedStringArray = PackedStringArray()
	lines.append("# Report benchmark")
	lines.append("")
	lines.append("- Data (UTC): %s" % info.get("date", ""))
	lines.append("- Godot: %s · OS: %s · CPU: %s (%d thread) · build di debug: %s" % [
		info.get("godot", ""), info.get("os", ""), info.get("cpu", ""),
		int(info.get("cpu_count", 0)), str(info.get("debug_build", true))])
	lines.append("")
	for scenario: BenchmarkScenario in scenarios:
		var kind: String = " _(calibrazione dell'infrastruttura, non è simulazione di gioco)_" if scenario.is_calibration() else ""
		lines.append("## `%s`%s" % [scenario.get_id(), kind])
		lines.append("")
		lines.append(scenario.get_description())
		lines.append("")
		lines.append("| Abitanti | Media ms/passo | p95 ms | Max ms | Passi |")
		lines.append("|---:|---:|---:|---:|---:|")
		for r: Dictionary in results:
			if r["scenario"] != scenario.get_id():
				continue
			lines.append("| %d | %.3f | %.3f | %.3f | %d |" % [
				int(r["population"]), float(r["mean_ms"]), float(r["p95_ms"]), float(r["max_ms"]), int(r["steps"])])
		lines.append("")
	return "\n".join(lines)


## Carica gli scenari da `SCENARIO_DIR` (ordinati per nome file).
static func load_scenarios(filter: String = "") -> Array[BenchmarkScenario]:
	var out: Array[BenchmarkScenario] = []
	var files: PackedStringArray = DirAccess.get_files_at(SCENARIO_DIR)
	files.sort()
	for file: String in files:
		if not file.ends_with(".gd") or (filter != "" and not file.contains(filter)):
			continue
		var script: GDScript = load(SCENARIO_DIR.path_join(file)) as GDScript
		var scenario: BenchmarkScenario = script.new() as BenchmarkScenario
		if scenario != null:
			out.append(scenario)
	return out
